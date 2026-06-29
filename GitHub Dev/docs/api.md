# SynapseAI API Documentation

## Authentication

### POST /api/auth/register
Create a new user.

Body:
- email: string
- name: string
- password: string

Response:
- id
- email
- name
- role

### POST /api/auth/login
Log in and receive a JWT access token.

Body:
- email: string
- password: string

Response:
- access_token
- token_type

## Chat

### POST /api/chat/chats
Create a new chat conversation.

Headers:
- Authorization: Bearer <token>

Body:
- workspace_id: string
- title: string

Response:
- id
- workspace_id
- title
- created_by
- metadata

### POST /api/chat/messages
Store a new chat message.

Headers:
- Authorization: Bearer <token>

Body:
- chat_id: string
- sender: string
- content: string
- role: string

Response:
- status
- message
