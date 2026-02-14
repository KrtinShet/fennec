# E23: Documentation & Onboarding

## Overview

Creates comprehensive user documentation and builds a guided onboarding wizard for first-time users. Documentation covers all major features including threads, CLI, agent configuration, and environment setup. The onboarding wizard walks new users through workspace creation, GitHub connection, project setup, and first thread creation.

## Priority

LOW -- Needed for launch to reduce support burden and improve user activation.

## Dependencies

- All features must be stable (Phases 1-8)

## Stories

| ID      | Story                                                                      | Estimate        | Status      |
| ------- | -------------------------------------------------------------------------- | --------------- | ----------- |
| E23-S01 | [User Documentation](./stories/story-e23-s01-user-documentation/README.md) | Week 21 Day 1-3 | Not Started |
| E23-S02 | [Onboarding Flow](./stories/story-e23-s02-onboarding-flow/README.md)       | Week 21 Day 3-5 | Not Started |

## Technical Notes

- Documentation hosted within the app (or as a separate docs site)
- Onboarding wizard implemented as a modal/full-screen flow in the web app
- Onboarding state persisted per user (completed steps, dismissed)
- Skip/dismiss option available at every step
