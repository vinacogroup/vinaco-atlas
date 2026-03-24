# Sổ tay Prompt Cursor (CodeAtlas MCP)

Các prompt copy/paste cho Cursor chat khi đã cấu hình MCP server `code-atlas`.

## Điều kiện trước khi dùng

```bash
code-atlas analyze /absolute/path/to/repo
code-atlas mcp
```

## 1) Debug lỗi production

```text
Dùng CodeAtlas MCP tools theo thứ tự:
1) auto_context với sessionId="cursor-debug", focus="login error in AuthService", repo="/absolute/path/to/repo"
2) query với query="AuthService login error", limit=10, sessionId="cursor-debug", repo="/absolute/path/to/repo"
3) context cho symbol "AuthService.login"
4) impact cho "AuthService.login" với maxDepth=3
Trả về: root-cause candidates, call chain và các module downstream rủi ro.
```

## 2) Làm feature mới an toàn

```text
Dùng CodeAtlas MCP tools:
1) query cho "payment flow" và "payment service" trong repo="/absolute/path/to/repo", sessionId="cursor-feature"
2) auto_context với focus="add refund flow", sessionId="cursor-feature"
3) impact cho "PaymentService" maxDepth=3
Trả về: điểm chèn code hợp lý, pattern tương tự và blast radius trước khi code.
```

## 3) Refactor chắc chắn hơn

```text
Dùng CodeAtlas MCP tools để chuẩn bị refactor:
1) query cho "OldServiceName" (sessionId="cursor-refactor")
2) context cho symbol "OldServiceName"
3) impact cho "OldServiceName" maxDepth=4
Sau đó đề xuất thứ tự refactor an toàn và danh sách test cần chạy.
```

## 4) Review thay đổi gần đây nhanh

```text
Dùng CodeAtlas MCP tools:
1) detect_changes cho repo="/absolute/path/to/repo"
2) auto_context với focus="summarize changed risky areas", sessionId="cursor-review"
3) context cho top 3 symbol rủi ro cao
Trả về: checklist review ngắn gọn, ưu tiên file rủi ro cao trước.
```

## 5) Onboard repo mới

```text
Dùng CodeAtlas MCP tools để onboard:
1) list_repos
2) query cho "auth", "database", "queue", "api" với sessionId="cursor-onboard"
3) auto_context cho từng subsystem (auth, billing, notification)
Trả về: sơ đồ kiến trúc và điểm bắt đầu đóng góp.
```

## 6) Kiểm tra nhanh bằng Cypher

```text
Dùng tool cypher với repo="/absolute/path/to/repo":
MATCH (s:Symbol)
WHERE s.name CONTAINS 'Auth'
RETURN s
LIMIT 20
Sau đó tóm tắt findings.
```