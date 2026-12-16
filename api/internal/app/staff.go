package app

import (
	"errors"
	"net/http"
	"regexp"
	"slices"
	"strings"
	"unicode/utf8"

	"github.com/jackc/pgx/v5"
	"golang.org/x/crypto/bcrypt"
)

var (
	staffUsername    = regexp.MustCompile(`^[a-zA-Z0-9._-]{3,80}$`)
	staffPermissions = []string{"inventory", "orders", "catalog", "support"}
)

type StaffProfile struct {
	ID          string   `json:"-"`
	Username    string   `json:"username"`
	Name        string   `json:"name"`
	Permissions []string `json:"permissions"`
}

type staffAccount struct {
	ID string `json:"id"`
	StaffProfile
	Active bool `json:"active"`
}

type staffSettings struct {
	Name        string   `json:"name"`
	Permissions []string `json:"permissions"`
	Active      *bool    `json:"active"`
	Password    string   `json:"password"`
}

func (a *App) staffRoute(permission string, h endpoint) http.HandlerFunc {
	return a.wrap(true, false, func(w http.ResponseWriter, r *http.Request, s *Session) error {
		if !s.Admin && (s.Staff == nil || (permission != "" && !slices.Contains(s.Staff.Permissions, permission))) {
			return &fault{403, "forbidden", "حساب شما به این بخش دسترسی ندارد."}
		}
		return h(w, r, s)
	})
}

func (a *App) listStaff(w http.ResponseWriter, r *http.Request, _ *Session) error {
	limit, offset, err := page(r)
	if err != nil {
		return err
	}
	rows, err := a.DB.Query(r.Context(), `
		SELECT id, username, display_name, permissions, active FROM admin_users
		WHERE role_id='staff' ORDER BY username LIMIT $1 OFFSET $2`, limit, offset)
	if err != nil {
		return err
	}
	defer rows.Close()
	accounts := []staffAccount{}
	for rows.Next() {
		var account staffAccount
		if err := rows.Scan(&account.ID, &account.Username, &account.Name, &account.Permissions, &account.Active); err != nil {
			return err
		}
		accounts = append(accounts, account)
	}
	if err := rows.Err(); err != nil {
		return err
	}
	write(w, 200, accounts)
	return nil
}

func (settings *staffSettings) validate() error {
	settings.Name = strings.TrimSpace(settings.Name)
	if size := utf8.RuneCountInString(settings.Name); size < 2 || size > 80 || strings.ContainsRune(settings.Name, 0) || settings.Permissions == nil {
		return bad("نام نمایشی و دسترسی‌ها را بررسی کنید.")
	}
	for _, permission := range settings.Permissions {
		if !slices.Contains(staffPermissions, permission) {
			return bad("دسترسی انتخاب‌شده معتبر نیست.")
		}
	}
	slices.Sort(settings.Permissions)
	settings.Permissions = slices.Compact(settings.Permissions)
	return nil
}

func staffPasswordHash(password string) (string, error) {
	if utf8.RuneCountInString(password) < 12 || len(password) > 72 {
		return "", bad("گذرواژه باید دست‌کم ۱۲ نویسه و حداکثر ۷۲ بایت باشد.")
	}
	encoded, err := bcrypt.GenerateFromPassword([]byte(password), 12)
	return string(encoded), err
}

func (a *App) createStaff(w http.ResponseWriter, r *http.Request, s *Session) error {
	var body struct {
		Username string `json:"username"`
		staffSettings
	}
	if err := decode(w, r, &body); err != nil {
		return err
	}
	body.Username = strings.TrimSpace(body.Username)
	if !staffUsername.MatchString(body.Username) {
		return bad("نام کاربری باید ۳ تا ۸۰ حرف انگلیسی، عدد، نقطه، خط تیره یا زیرخط داشته باشد.")
	}
	if err := body.validate(); err != nil {
		return err
	}
	password, err := staffPasswordHash(body.Password)
	if err != nil {
		return err
	}
	account := staffAccount{ID: token(16), StaffProfile: StaffProfile{
		Username: body.Username, Name: body.Name, Permissions: body.Permissions,
	}, Active: true}
	err = a.transact(r.Context(), func(tx pgx.Tx) error {
		result, err := tx.Exec(r.Context(), `
			INSERT INTO admin_users (id, username, display_name, permissions, password_hash, role_id)
			VALUES ($1,$2,$3,$4,$5,'staff') ON CONFLICT (username) DO NOTHING`,
			account.ID, account.Username, account.Name, account.Permissions, password)
		if err != nil {
			return err
		}
		if result.RowsAffected() == 0 {
			return conflict("این نام کاربری قبلاً ثبت شده است.")
		}
		return auditTx(r, tx, s, "staff.create", account.ID, account.Username)
	})
	if err != nil {
		return err
	}
	write(w, 201, account)
	return nil
}

func (a *App) updateStaff(w http.ResponseWriter, r *http.Request, s *Session) error {
	var body staffSettings
	if err := decode(w, r, &body); err != nil {
		return err
	}
	if err := body.validate(); err != nil {
		return err
	}
	if body.Active == nil {
		return bad("وضعیت حساب را مشخص کنید.")
	}
	var password string
	if body.Password != "" {
		var err error
		password, err = staffPasswordHash(body.Password)
		if err != nil {
			return err
		}
	}
	id := r.PathValue("id")
	account := staffAccount{ID: id, StaffProfile: StaffProfile{Name: body.Name, Permissions: body.Permissions}, Active: *body.Active}
	err := a.transact(r.Context(), func(tx pgx.Tx) error {
		err := tx.QueryRow(r.Context(), `
			UPDATE admin_users SET display_name=$2, permissions=$3, active=$4,
				password_hash=coalesce(nullif($5,''),password_hash)
			WHERE id=$1 AND role_id='staff' RETURNING username`,
			id, account.Name, account.Permissions, account.Active, password).Scan(&account.Username)
		if err != nil {
			return err
		}
		if !account.Active || password != "" {
			if _, err := tx.Exec(r.Context(), "UPDATE sessions SET admin_id=NULL WHERE admin_id=$1", id); err != nil {
				return err
			}
		}
		return auditTx(r, tx, s, "staff.update", id, account.Username)
	})
	if err != nil {
		return err
	}
	write(w, 200, account)
	return nil
}

func (a *App) changeStaffPassword(w http.ResponseWriter, r *http.Request, s *Session) error {
	var body struct {
		Current  string `json:"current"`
		Password string `json:"password"`
	}
	if err := decode(w, r, &body); err != nil {
		return err
	}
	var currentHash string
	if err := a.DB.QueryRow(r.Context(), "SELECT password_hash FROM admin_users WHERE id=$1 AND active", s.Staff.ID).Scan(&currentHash); err != nil {
		return err
	}
	if len(body.Current) > 72 || bcrypt.CompareHashAndPassword([]byte(currentHash), []byte(body.Current)) != nil {
		return bad("گذرواژه فعلی درست نیست.")
	}
	password, err := staffPasswordHash(body.Password)
	if err != nil {
		return err
	}
	err = a.transact(r.Context(), func(tx pgx.Tx) error {
		var id string
		err := tx.QueryRow(r.Context(), `
			UPDATE admin_users SET password_hash=$2 WHERE id=$1 AND password_hash=$3 AND active RETURNING id`,
			s.Staff.ID, password, currentHash).Scan(&id)
		if errors.Is(err, pgx.ErrNoRows) {
			return conflict("حساب تغییر کرده است. دوباره تلاش کنید.")
		}
		if err != nil {
			return err
		}
		if _, err := tx.Exec(r.Context(), "UPDATE sessions SET admin_id=NULL WHERE admin_id=$1 AND id<>$2", id, s.ID); err != nil {
			return err
		}
		return auditTx(r, tx, s, "staff.password", id, "")
	})
	if err != nil {
		return err
	}
	write(w, 200, map[string]bool{"ok": true})
	return nil
}
