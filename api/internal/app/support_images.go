package app

import (
	"errors"
	"io"
	"net/http"
	"strconv"
	"strings"
	"unicode/utf8"
)

const maxSupportImage = 2 << 20

func supportPayload(w http.ResponseWriter, r *http.Request) (body, key string, image []byte, err error) {
	r.Body = http.MaxBytesReader(w, r.Body, maxSupportImage+(16<<10))
	if err = r.ParseMultipartForm(maxSupportImage); err != nil {
		return "", "", nil, bad("پیام یا تصویر معتبر نیست. حجم تصویر باید حداکثر ۲ مگابایت باشد.")
	}
	defer r.MultipartForm.RemoveAll()
	body = strings.TrimSpace(r.PostForm.Get("body"))
	key = r.PostForm.Get("request_key")
	if !supportKey.MatchString(key) || !utf8.ValidString(body) || strings.ContainsRune(body, 0) || utf8.RuneCountInString(body) > 2000 {
		return "", "", nil, bad("متن یا شناسه پیام معتبر نیست. حداکثر طول پیام ۲۰۰۰ نویسه است.")
	}
	file, _, err := r.FormFile("image")
	if err == nil {
		defer file.Close()
		image, err = io.ReadAll(io.LimitReader(file, maxSupportImage+1))
		mime := http.DetectContentType(image)
		if err != nil || len(image) > maxSupportImage || (mime != "image/jpeg" && mime != "image/png" && mime != "image/webp") {
			return "", "", nil, bad("تصویر باید JPEG، PNG یا WebP و حداکثر ۲ مگابایت باشد.")
		}
	} else if !errors.Is(err, http.ErrMissingFile) {
		return "", "", nil, bad("تصویر معتبر نیست.")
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
