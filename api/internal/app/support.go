package app

import (
	"errors"
	"fmt"
	"net/http"
	"regexp"
	"slices"
	"strconv"
	"strings"
	"time"
	"unicode/utf8"

	"github.com/jackc/pgx/v5"
)

const supportBatch = 50

var supportKey = regexp.MustCompile(`^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$`)

type supportMessage struct {
	ID        int64     `json:"id"`
	Body      string    `json:"body"`
	Staff     bool      `json:"staff"`
	HasImage  bool      `json:"has_image"`
	CreatedAt time.Time `json:"created_at"`
}

type supportConversation struct {
	ID        string    `json:"id"`
	Preview   string    `json:"preview"`
	UpdatedAt time.Time `json:"updated_at"`
	Unread    bool      `json:"unread"`
}

func (a *App) supportRoutes(m *http.ServeMux) {
	m.HandleFunc("GET /api/v1/support/messages", a.wrap(true, false, a.supportMessages))
	m.HandleFunc("POST /api/v1/support/messages", a.wrap(true, false, a.sendSupportMessage))
	m.HandleFunc("GET /api/v1/support/messages/{message}/image", a.wrap(true, false, a.supportImage))
	m.HandleFunc("GET /api/v1/staff/support", a.staffRoute("support", a.supportInbox))
	m.HandleFunc("GET /api/v1/staff/support/{id}/messages", a.staffRoute("support", a.supportMessages))
	m.HandleFunc("POST /api/v1/staff/support/{id}/messages", a.staffRoute("support", a.sendSupportMessage))
	m.HandleFunc("GET /api/v1/staff/support/{id}/messages/{message}/image", a.staffRoute("support", a.supportImage))
	m.HandleFunc("POST /api/v1/staff/support/{id}/read", a.staffRoute("support", a.readSupport))
}

func (a *App) supportThread(r *http.Request, s *Session) (string, error) {
	var id string
	if thread := r.PathValue("id"); thread != "" {
		err := a.DB.QueryRow(r.Context(), "SELECT id FROM support_conversations WHERE id=$1", thread).Scan(&id)
		return id, err
	}
	err := a.DB.QueryRow(r.Context(), "SELECT id FROM support_conversations WHERE session_id=$1", s.ID).Scan(&id)
	return id, err
}

func (a *App) supportMessages(w http.ResponseWriter, r *http.Request, s *Session) error {
	after, err := supportCursor(r, "after")
	if err != nil {
		return err
	}
	before, err := supportCursor(r, "before")
	if err != nil {
		return err
	}
	if before > 0 && after > 0 {
		return bad("فقط یک نشانگر پیام مجاز است.")
	}
	id, err := a.supportThread(r, s)
	if errors.Is(err, pgx.ErrNoRows) && r.PathValue("id") == "" {
		write(w, 200, []supportMessage{})
		return nil
	}
	if err != nil {
		return err
	}
	query := `SELECT id, body, staff_id IS NOT NULL, image IS NOT NULL, created_at
		FROM support_messages WHERE conversation_id=$1`
	var args []any
	order := "DESC"
	switch {
	case after > 0:
		query += " AND id>$2"
		args = append(args, id, after)
		order = "ASC"
	case before > 0:
		query += " AND id<$2"
		args = append(args, id, before)
	default:
		args = append(args, id)
	}
	rows, err := a.DB.Query(r.Context(), fmt.Sprintf("%s ORDER BY id %s LIMIT %d", query, order, supportBatch), args...)
	if err != nil {
		return err
	}
	messages, err := pgx.CollectRows(rows, func(row pgx.CollectableRow) (supportMessage, error) {
		var m supportMessage
		err := row.Scan(&m.ID, &m.Body, &m.Staff, &m.HasImage, &m.CreatedAt)
		return m, err
	})
	if err != nil {
		return err
	}
	if after == 0 {
		slices.Reverse(messages)
	}
	write(w, 200, messages)
	return nil
}

func supportCursor(r *http.Request, name string) (int64, error) {
	value := r.URL.Query().Get(name)
	if value == "" {
		return 0, nil
	}
	id, err := strconv.ParseInt(value, 10, 64)
	if err != nil || id < 1 {
		return 0, bad("نشانگر پیام معتبر نیست.")
	}
	return id, nil
}

func (a *App) sendSupportMessage(w http.ResponseWriter, r *http.Request, s *Session) error {
	body, key, image, err := supportPayload(w, r)
	if err != nil {
		return err
	}
	staff := r.PathValue("id") != ""
	var message supportMessage
	err = a.transact(r.Context(), func(tx pgx.Tx) error {
		id := r.PathValue("id")
		var staffID string
		if staff {
			staffID = s.Staff.ID
			if err := tx.QueryRow(r.Context(), "SELECT id FROM support_conversations WHERE id=$1 FOR UPDATE", id).Scan(&id); err != nil {
				return err
			}
		} else {
			if _, err := tx.Exec(r.Context(), `
				INSERT INTO support_conversations (id, session_id) VALUES ($1,$2)
				ON CONFLICT (session_id) DO NOTHING`, token(16), s.ID); err != nil {
				return err
			}
			if err := tx.QueryRow(r.Context(), "SELECT id FROM support_conversations WHERE session_id=$1 FOR UPDATE", s.ID).Scan(&id); err != nil {
				return err
			}
		}

		// A lock on the conversation keeps cursor order aligned with commit order.
		err := tx.QueryRow(r.Context(), `
			SELECT id, body, staff_id IS NOT NULL, image IS NOT NULL, created_at
			FROM support_messages WHERE conversation_id=$1 AND request_key=$2 AND staff_id IS NOT DISTINCT FROM nullif($3,'')`,
			id, key, staffID).Scan(&message.ID, &message.Body, &message.Staff, &message.HasImage, &message.CreatedAt)
		if !errors.Is(err, pgx.ErrNoRows) {
			return err
		}
		if !staff {
			var recent int
			err := tx.QueryRow(r.Context(), `
				SELECT count(*) FROM (
					SELECT 1 FROM support_messages WHERE conversation_id=$1 AND staff_id IS NULL
					AND created_at>now()-interval '1 minute' ORDER BY id DESC LIMIT 20
				) AS recent`, id).Scan(&recent)
			if err != nil {
				return err
			}
			if recent >= 20 {
				return &fault{429, "rate_limited", "لطفاً یک دقیقه صبر کنید و دوباره پیام بفرستید."}
			}
		}
		err = tx.QueryRow(r.Context(), `
			INSERT INTO support_messages (conversation_id, staff_id, body, image, request_key, created_at)
			VALUES ($1,nullif($2,''),$3,$4,$5,clock_timestamp()) ON CONFLICT (conversation_id,request_key) DO NOTHING
			RETURNING id, body, staff_id IS NOT NULL, image IS NOT NULL, created_at`,
			id, staffID, body, image, key).Scan(&message.ID, &message.Body, &message.Staff, &message.HasImage, &message.CreatedAt)
		if errors.Is(err, pgx.ErrNoRows) {
			return conflict("شناسه پیام تکراری است.")
		}
		if err != nil {
			return err
		}
		_, err = tx.Exec(r.Context(), "UPDATE support_conversations SET updated_at=clock_timestamp() WHERE id=$1", id)
		return err
	})
	if err != nil {
		return err
	}
	write(w, 200, message)
	return nil
}

func (a *App) supportInbox(w http.ResponseWriter, r *http.Request, s *Session) error {
	limit, offset, err := page(r)
	if err != nil {
		return err
	}
	q := strings.TrimSpace(r.URL.Query().Get("q"))
	if utf8.RuneCountInString(q) > 100 || strings.ContainsRune(q, 0) {
		return bad("عبارت جستجو طولانی است.")
	}
	rows, err := a.DB.Query(r.Context(), `
		SELECT c.id, latest.body, c.updated_at, incoming.unread
		FROM support_conversations c
		CROSS JOIN LATERAL (
			SELECT body FROM support_messages WHERE conversation_id=c.id ORDER BY id DESC LIMIT 1
		) latest
		LEFT JOIN support_reads reads ON reads.conversation_id=c.id AND reads.staff_id=$1
		CROSS JOIN LATERAL (
			SELECT EXISTS (
				SELECT 1 FROM support_messages
				WHERE conversation_id=c.id AND staff_id IS NULL AND id>coalesce(reads.message_id,0)
			) AS unread
		) incoming
		WHERE (NOT $2 OR incoming.unread) AND ($3='' OR strpos(c.id,lower($3))=1 OR strpos(lower(latest.body),lower($3))>0)
		ORDER BY c.updated_at DESC, c.id DESC LIMIT $4 OFFSET $5`,
		s.Staff.ID, r.URL.Query().Get("unread") == "true", q, limit, offset)
	if err != nil {
		return err
	}
	conversations, err := pgx.CollectRows(rows, func(row pgx.CollectableRow) (supportConversation, error) {
		var c supportConversation
		err := row.Scan(&c.ID, &c.Preview, &c.UpdatedAt, &c.Unread)
		return c, err
	})
	if err != nil {
		return err
	}
	write(w, 200, conversations)
	return nil
}

func (a *App) readSupport(w http.ResponseWriter, r *http.Request, s *Session) error {
	var body struct {
		MessageID int64 `json:"message_id"`
	}
	if err := decode(w, r, &body); err != nil {
		return err
	}
	var id int64
	err := a.DB.QueryRow(r.Context(), `
		INSERT INTO support_reads (staff_id, conversation_id, message_id)
		SELECT $1, conversation_id, id FROM support_messages WHERE conversation_id=$2 AND id=$3
		ON CONFLICT (staff_id, conversation_id) DO UPDATE
		SET message_id=greatest(support_reads.message_id,excluded.message_id)
		RETURNING message_id`, s.Staff.ID, r.PathValue("id"), body.MessageID).Scan(&id)
	if err != nil {
		return err
	}
	write(w, 200, map[string]bool{"ok": true})
	return nil
}
