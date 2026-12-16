package app

import (
	"context"
	"crypto/subtle"
	"errors"
	"net"
	"net/http"
	"strings"
	"time"

	"github.com/jackc/pgx/v5"
	"golang.org/x/crypto/bcrypt"
)

var unauthenticated = &fault{401, "unauthenticated", "نشست منقضی شده است. صفحه را تازه کنید."}

func (a *App) readSession(r *http.Request) (*Session, error) {
	c, err := r.Cookie("behnosh_session")
	if err != nil {
		return nil, unauthenticated
	}
	s := &Session{}
	staff := &StaffProfile{}
	err = a.DB.QueryRow(r.Context(), `
		SELECT s.id, s.csrf_token, coalesce(u.role_id='admin',false),
		       coalesce(u.id,''), coalesce(u.username,''), coalesce(nullif(u.display_name,''),u.username,''),
		       coalesce(u.permissions,'{}')
		FROM sessions s LEFT JOIN admin_users u ON s.admin_id=u.id AND u.active
		WHERE s.token_hash=$1 AND s.expires_at>now()`, hash(c.Value)).
		Scan(&s.ID, &s.CSRF, &s.Admin, &staff.ID, &staff.Username, &staff.Name, &staff.Permissions)
	if staff.ID != "" {
		s.Staff = staff
	}
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, unauthenticated
	}
	return s, err
}
func (a *App) cookie(w http.ResponseWriter, value string, age int) {
	http.SetCookie(w, &http.Cookie{Name: "behnosh_session", Value: value, Path: "/", HttpOnly: true, Secure: a.Config.SecureCookies, SameSite: http.SameSiteLaxMode, MaxAge: age})
}
func (a *App) checkCSRF(r *http.Request, s *Session) error {
	if !allowedOrigin(a.Config.Origin, r.Header.Get("Origin")) || subtle.ConstantTimeCompare([]byte(r.Header.Get("X-CSRF-Token")), []byte(s.CSRF)) != 1 {
		return &fault{403, "csrf", "درخواست معتبر نیست. صفحه را تازه کنید."}
	}
	return nil
}
func (a *App) session(w http.ResponseWriter, r *http.Request, _ *Session) error {
	s, err := a.readSession(r)
	if err == nil {
		write(w, 200, s)
		return nil
	}
	if !errors.Is(err, unauthenticated) {
		return err
	}
	secret := token(32)
	s = &Session{ID: token(16), CSRF: token(32)}
	err = a.transact(r.Context(), func(tx pgx.Tx) error {
		_, e := tx.Exec(r.Context(), "INSERT INTO sessions(id,token_hash,csrf_token,expires_at) VALUES($1,$2,$3,$4)", s.ID, hash(secret), s.CSRF, time.Now().Add(7*24*time.Hour))
		if e != nil {
			return e
		}
		_, e = tx.Exec(r.Context(), "INSERT INTO carts(id,session_id) VALUES($1,$2)", token(16), s.ID)
		return e
	})
	if err != nil {
		return err
	}
	a.cookie(w, secret, 7*86400)
	write(w, 200, s)
	return nil
}
func (a *App) login(w http.ResponseWriter, r *http.Request, s *Session) error {
	var body struct {
		Username string `json:"username"`
		Password string `json:"password"`
	}
	if err := decode(w, r, &body); err != nil {
		return err
	}
	if len(body.Username) > 80 || len(body.Password) > 72 || len(body.Password) < 1 {
		return bad("نام کاربری یا گذرواژه معتبر نیست.")
	}
	host, _, _ := net.SplitHostPort(r.RemoteAddr)
	identity := hash(host) // Do not trust forwarded IP headers.
	var failures int
	err := a.DB.QueryRow(r.Context(), `INSERT INTO login_attempts(identity_hash,failures,window_start) VALUES($1,1,now()) ON CONFLICT(identity_hash) DO UPDATE SET failures=CASE WHEN login_attempts.window_start<now()-interval '15 minutes' THEN 1 ELSE login_attempts.failures+1 END,window_start=CASE WHEN login_attempts.window_start<now()-interval '15 minutes' THEN now() ELSE login_attempts.window_start END RETURNING failures`, identity).Scan(&failures)
	if err != nil {
		return err
	}
	if failures > 10 {
		return &fault{429, "rate_limited", "تلاش‌های زیادی انجام شده؛ ۱۵ دقیقه بعد تلاش کنید."}
	}
	staff := &StaffProfile{}
	var passwordHash, role string
	err = a.DB.QueryRow(r.Context(), `
		SELECT id, username, coalesce(nullif(display_name,''),username), permissions, password_hash, role_id
		FROM admin_users WHERE username=$1 AND active`, strings.TrimSpace(body.Username)).
		Scan(&staff.ID, &staff.Username, &staff.Name, &staff.Permissions, &passwordHash, &role)
	if errors.Is(err, pgx.ErrNoRows) {
		passwordHash = "$2a$12$P.CRPcYzOWG0VvVhjHCgWuEeMLvI06XSEbFlfyRmC7fzr7a/7CRRa"
	} else if err != nil {
		return err
	}
	invalid := &fault{401, "invalid_credentials", "نام کاربری یا گذرواژه نادرست است."}
	if bcrypt.CompareHashAndPassword([]byte(passwordHash), []byte(body.Password)) != nil || staff.ID == "" {
		return invalid
	}
	secret, csrf := token(32), token(32)
	err = a.transact(r.Context(), func(tx pgx.Tx) error {
		// Coordinate with password changes and account deactivation.
		var currentHash string
		err := tx.QueryRow(r.Context(), "SELECT password_hash FROM admin_users WHERE id=$1 AND active FOR UPDATE", staff.ID).Scan(&currentHash)
		if errors.Is(err, pgx.ErrNoRows) || (err == nil && currentHash != passwordHash) {
			return invalid
		}
		if err != nil {
			return err
		}
		return rotateSession(r.Context(), tx, s, secret, csrf, staff.ID, 8*time.Hour)
	})
	if err != nil {
		return err
	}
	s.CSRF, s.Staff, s.Admin = csrf, staff, role == "admin"
	a.cookie(w, secret, 8*3600)
	write(w, 200, s)
	return nil
}
func (a *App) logout(w http.ResponseWriter, r *http.Request, s *Session) error {
	secret, csrf := token(32), token(32)
	if err := rotateSession(r.Context(), a.DB, s, secret, csrf, "", 7*24*time.Hour); err != nil {
		return err
	}
	s.CSRF, s.Staff, s.Admin = csrf, nil, false
	a.cookie(w, secret, 7*86400)
	write(w, 200, s)
	return nil
}

func rotateSession(ctx context.Context, db interface {
	QueryRow(context.Context, string, ...any) pgx.Row
}, session *Session, secret, csrf, staffID string, lifetime time.Duration) error {
	var id string
	err := db.QueryRow(ctx, `
		UPDATE sessions SET token_hash=$1, csrf_token=$2, admin_id=nullif($3,''), expires_at=$4
		WHERE id=$5 AND csrf_token=$6 AND expires_at>now() RETURNING id`,
		hash(secret), csrf, staffID, time.Now().Add(lifetime), session.ID, session.CSRF).Scan(&id)
	if errors.Is(err, pgx.ErrNoRows) {
		return unauthenticated
	}
	return err
}
