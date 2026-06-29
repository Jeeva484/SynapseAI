# SynapseAI Database Schema

## Users
- id: UUID
- email: varchar
- name: varchar
- hashed_password: varchar
- role: enum(user, admin)
- created_at: timestamp
- updated_at: timestamp

## Workspaces
- id: UUID
- name: varchar
- owner_id: UUID (FK users.id)
- settings: jsonb
- created_at: timestamp

## Chats
- id: UUID
- workspace_id: UUID (FK workspaces.id)
- title: varchar
- created_by: UUID (FK users.id)
- metadata: jsonb
- created_at: timestamp

## Messages
- id: UUID
- chat_id: UUID (FK chats.id)
- sender: enum(user, assistant, system)
- content: text
- role: varchar
- created_at: timestamp

## Documents
- id: UUID
- workspace_id: UUID (FK workspaces.id)
- filename: varchar
- content: text
- metadata: jsonb
- created_at: timestamp

## Embeddings
- id: UUID
- document_id: UUID (FK documents.id)
- vector: vector
- chunk_text: text
- metadata: jsonb
- created_at: timestamp

## Agents
- id: UUID
- workspace_id: UUID (FK workspaces.id)
- name: varchar
- description: text
- config: jsonb
- created_by: UUID (FK users.id)
- created_at: timestamp

## ApiKeys
- id: UUID
- user_id: UUID (FK users.id)
- name: varchar
- key_hash: varchar
- permissions: jsonb
- created_at: timestamp

## Analytics
- id: UUID
- user_id: UUID
- workspace_id: UUID
- event_type: varchar
- payload: jsonb
- created_at: timestamp
