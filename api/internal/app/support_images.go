package app

import (
	"net/http"
	"strconv"
	"strings"
	"unicode/utf8"
)

func supportPayload(w http.ResponseWriter, r *http.Request) (body, key string, image []byte, err error) {
	r.Body = http.MaxBytesReader(w, r.Body, maxImageBytes+(16<<10))
	if err = r.ParseMultipartForm(maxImageBytes); err != nil {
		return "", "", nil, bad("پیام یا تصویر معتبر نیست. حجم تصویر باید حداکثر ۲ مگابایت باشد.")
	}
	defer r.MultipartForm.RemoveAll()
	body = strings.TrimSpace(r.PostForm.Get("body"))
	key = r.PostForm.Get("request_key")
	if !requestUUID.MatchString(key) || !utf8.ValidString(body) || strings.ContainsRune(body, 0) || utf8.RuneCountInString(body) > 2000 {
		return "", "", nil, bad("متن یا شناسه پیام معتبر نیست. حداکثر طول پیام ۲۰۰۰ نویسه است.")
	}
	image, err = readImage(r)
	if err != nil {
		return "", "", nil, err
	}
	if body == "" && len(image) == 0 {
		return "", "", nil, bad("متن پیام یا یک تصویر بفرستید.")
	}
	return body, key, image, nil
}

func (a *App) supportImage(w http.ResponseWriter, r *http.Request, s *Session) error {
	id, err := a.supportThread(r, s)
	if err != nil {
		return err
	}
	message, err := strconv.ParseInt(r.PathValue("message"), 10, 64)
	if err != nil || message <= 0 {
		return notFound
	}
	var image []byte
	err = a.DB.QueryRow(r.Context(), `
		SELECT image FROM support_messages WHERE conversation_id=$1 AND id=$2 AND image IS NOT NULL`,
		id, message).Scan(&image)
	if err != nil {
		return err
	}
	w.Header().Set("Content-Type", http.DetectContentType(image))
	w.Header().Set("Content-Disposition", "inline")
	w.Header().Set("Cross-Origin-Resource-Policy", "same-origin")
	_, _ = w.Write(image)
	return nil
}
