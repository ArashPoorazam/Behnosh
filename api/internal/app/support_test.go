package app

import (
	"bytes"
	"encoding/json"
	"io"
	"mime/multipart"
	"net/http"
	"net/url"
	"strconv"
	"testing"
)

func expectJSON[T any](t *testing.T, status int, body []byte, want int) T {
	t.Helper()
	if status != want {
		t.Fatalf("status %d, want %d: %s", status, want, body)
	}
	var result T
	if err := json.Unmarshal(body, &result); err != nil {
		t.Fatal(err)
	}
	return result
}

func (c *shopper) sendChat(t *testing.T, path, text, key string, image []byte) supportMessage {
	t.Helper()
	var data bytes.Buffer
	form := multipart.NewWriter(&data)
	if err := form.WriteField("body", text); err != nil {
		t.Fatal(err)
	}
	if err := form.WriteField("request_key", key); err != nil {
		t.Fatal(err)
	}
	if image != nil {
		part, err := form.CreateFormFile("image", "example.png")
		if err != nil {
			t.Fatal(err)
		}
		if _, err := part.Write(image); err != nil {
			t.Fatal(err)
		}
	}
	if err := form.Close(); err != nil {
		t.Fatal(err)
	}
	r, err := http.NewRequest("POST", c.f.server.URL+"/api/v1"+path, &data)
	if err != nil {
		t.Fatal(err)
	}
	r.Header.Set("Content-Type", form.FormDataContentType())
	r.Header.Set("Origin", "http://test.local")
	r.Header.Set("X-CSRF-Token", c.csrf)
	r.AddCookie(c.cookie)
	response, err := http.DefaultClient.Do(r)
	if err != nil {
		t.Fatal(err)
	}
	defer response.Body.Close()
	body, err := io.ReadAll(response.Body)
	if err != nil {
		t.Fatal(err)
	}
	return expectJSON[supportMessage](t, response.StatusCode, body, 200)
}

func TestSupportStaffPermissionsAndConversationOwnership(t *testing.T) {
	f := setup(t)
	admin := f.shopper(t)
	status, body := admin.call(t, "POST", "/login", map[string]string{
		"username": "admin", "password": "integration-password",
	})
	admin.csrf = expectJSON[Session](t, status, body, 200).CSRF
	status, body = admin.call(t, "POST", "/admin/staff", map[string]any{
		"username": "inbox.staff", "password": "support-password",
		"name": "تیم پشتیبانی", "permissions": []string{"support"},
	})
	account := expectJSON[staffAccount](t, status, body, 201)

	staff := f.shopper(t)
	status, body = staff.call(t, "POST", "/login", map[string]string{
		"username": account.Username, "password": "support-password",
	})
	session := expectJSON[Session](t, status, body, 200)
	staff.csrf = session.CSRF
	if session.Admin || session.Staff == nil || session.Staff.Username != account.Username {
		t.Fatalf("unexpected staff session: %+v", session)
	}
	for _, path := range []string{"/admin/staff", "/admin/orders", "/admin/audit"} {
		if status, _ := staff.call(t, "GET", path, nil); status != 403 {
			t.Fatalf("support staff accessed %s: %d", path, status)
		}
	}

	customer, otherCustomer := f.shopper(t), f.shopper(t)
	image := []byte{0x89, 'P', 'N', 'G', 0x0d, 0x0a, 0x1a, 0x0a}
	first := customer.sendChat(t, "/support/messages", "پرسش مشتری", "78e0d35b-a667-43d2-8b5f-794cf8effc92", image)
	duplicate := customer.sendChat(t, "/support/messages", "پرسش مشتری", "78e0d35b-a667-43d2-8b5f-794cf8effc92", image)
	if duplicate.ID != first.ID || first.Staff || !first.HasImage {
		t.Fatalf("customer send was not idempotent or lost its attachment: %+v %+v", first, duplicate)
	}
	status, body = otherCustomer.call(t, "GET", "/support/messages", nil)
	if items := expectJSON[[]supportMessage](t, status, body, 200); len(items) != 0 {
		t.Fatal("another customer's messages were returned")
	}
	imagePath := "/support/messages/" + strconv.FormatInt(first.ID, 10) + "/image"
	if status, _ := otherCustomer.call(t, "GET", imagePath, nil); status != 404 {
		t.Fatal("attachment was visible to another customer")
	}
	if status, imageBody := customer.call(t, "GET", imagePath, nil); status != 200 || !bytes.Equal(imageBody, image) {
		t.Fatalf("attachment was unavailable to its customer: %d", status)
	}
	if status, _ := otherCustomer.call(t, "GET", "/staff/support", nil); status != 403 {
		t.Fatal("anonymous customer entered the inbox")
	}

	status, body = staff.call(t, "GET", "/staff/support?unread=true&q="+url.QueryEscape("پرسش"), nil)
	threads := expectJSON[[]supportConversation](t, status, body, 200)
	if len(threads) != 1 || !threads[0].Unread {
		t.Fatalf("unread inbox did not contain the new conversation: %+v", threads)
	}
	thread := "/staff/support/" + threads[0].ID
	status, body = staff.call(t, "POST", thread+"/read", map[string]int64{"message_id": first.ID})
	expectJSON[map[string]bool](t, status, body, 200)
	status, body = staff.call(t, "GET", "/staff/support?unread=true", nil)
	if items := expectJSON[[]supportConversation](t, status, body, 200); len(items) != 0 {
		t.Fatal("staff read marker was not recorded")
	}
	status, body = admin.call(t, "GET", "/staff/support?unread=true", nil)
	if items := expectJSON[[]supportConversation](t, status, body, 200); len(items) != 1 {
		t.Fatal("staff read marker affected another account")
	}

	reply := staff.sendChat(t, thread+"/messages", "پاسخ پشتیبانی", "368bf41c-a667-43d2-8b5f-794cf8effc31", nil)
	status, body = customer.call(t, "GET", "/support/messages?after="+strconv.FormatInt(first.ID, 10), nil)
	items := expectJSON[[]supportMessage](t, status, body, 200)
	if len(items) != 1 || items[0].ID != reply.ID || !items[0].Staff {
		t.Fatalf("customer could not retrieve the staff reply: %+v", items)
	}

	status, body = admin.call(t, "PATCH", "/admin/staff/"+account.ID, map[string]any{
		"name": account.Name, "permissions": []string{"support"}, "active": false,
	})
	expectJSON[staffAccount](t, status, body, 200)
	if status, _ := staff.call(t, "GET", thread+"/messages", nil); status != 403 {
		t.Fatal("disabled staff session retained support access")
	}
}
