# E44-S03 - CLI Token Management

## Overview

- Epic: [E44 - Unified Token-Based Auth](../../README.md)
- Sprint: Sprint 23
- Planned window: Week 46 Day 3-4
- Status: Not Started

## Goal

Implement token issuance, rotation, and revocation for CLI authentication. Users authenticate via `fennec login` (browser OAuth flow or email/password), receive a long-lived CLI token, and the CLI stores it securely in the system keychain or config file.

## Tasks

- [ ] Implement `POST /api/auth/tokens/cli` endpoint to issue CLI tokens with user-selected scopes
- [ ] Implement `DELETE /api/auth/tokens/:id` endpoint for token revocation
- [ ] Implement `POST /api/auth/tokens/:id/rotate` endpoint to issue a new token and revoke the old one
- [ ] Add `fennec login` command to CLI that initiates browser-based OAuth and stores the returned token
- [ ] Add `fennec logout` command that revokes the stored CLI token
- [ ] Add `fennec token list` command showing active tokens with scopes and expiry
- [ ] Store CLI tokens in OS keychain (macOS Keychain, Linux Secret Service) with plaintext fallback

## Acceptance Criteria

- `fennec login` opens a browser, completes OAuth, and stores a CLI token locally
- CLI token has `cli` type with configurable scopes (default: full workspace access)
- Token rotation issues a new token atomically (old token invalid immediately after)
- `fennec token list` displays all active tokens for the authenticated user
- CLI tokens are stored in OS keychain when available; fallback to `~/.fennec/credentials` with 0600 permissions
