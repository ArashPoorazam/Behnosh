package app

import (
	"errors"
	"io"
	"net/http"
)

const maxImageBytes = 2 << 20

func readImage(r *http.Request) ([]byte, error) {
	file, _, err := r.FormFile("image")
	if errors.Is(err, http.ErrMissingFile) {
		return nil, nil
	}
	if err != nil {
		return nil, bad("تصویر معتبر نیست.")
	}
	defer file.Close()
	image, err := io.ReadAll(io.LimitReader(file, maxImageBytes+1))
	mime := http.DetectContentType(image)
	if err != nil || int64(len(image)) > maxImageBytes || (mime != "image/jpeg" && mime != "image/png" && mime != "image/webp") {
		return nil, bad("تصویر باید JPEG، PNG یا WebP و حداکثر ۲ مگابایت باشد.")
	}
	return image, nil
}
