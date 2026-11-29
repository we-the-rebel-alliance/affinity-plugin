# Errors

Every failure reads `CODE: What happened. Next step: What to do.` The code is stable, so a script can branch on it; the
next step says what a person can do now.

The full table of codes is generated from the contract into the [README](https://github.com/we-the-rebel-alliance/affinity-plugin#errors),
one line for each.

## The common ones

- **`NEEDS_SIGN_IN`**: the alias's MCP server has no sign-in. Run `/connect` and choose that server (`affinity`,
  `affinity-work`, …), then call again.
- **`ACCOUNT_REQUIRED`**: more than one alias is configured and the call named none. Pass `account`; the refusal's next
  step lists the aliases. `ACCOUNT_UNKNOWN` means the alias is not one `options.accounts` declares.
- **`Unknown client_id` at sign-in**: an Affinity admin must add OpenCode's client URL under Settings, Manage Apps, or
  the alias's profile sets `clientId` to your organisation's own Public OAuth app.
- **`RATE_LIMITED`**: Affinity refused the call for a burst limit or the firm's shared monthly API quota. Wait, do not
  retry in a loop, and ask an Affinity admin if it says the monthly quota.
- **`CURSOR_INVALID`**: a cursor belongs to the account and source that issued it. Pass it with the same `account`, or
  start again with `since`.
- **`HOST_UNTESTED`**: OpenCode is outside the plugin's tested range (`>=2.4.1 <2.5.0`). Pin a supported release.
- **`UNAVAILABLE`**: the provider could not be reached, or its answer was not the shape Affinity promises. A missing
  answer is unknown, never zero: an unanswered page is not an empty page. Try again, then check the plugin's status.
- **`SCHEMA_VIOLATION` from setup**: a bundled `skills/<id>/SKILL.md` has invalid YAML, a missing name or description,
  or an empty body. The error names the file and the next step; fix the skill file, then reload the plugin.
- **An alias that stays in error**: its MCP server is missing, disabled or failed. Check `options.accounts`, then reload
  the plugin; `status` (`tools.affinity.status` in Code Mode) names the state and the next step.

## The skill loader

The plugin uses the contract's `SCHEMA_VIOLATION` code for a bundled `skills/<id>/SKILL.md` whose frontmatter is not
valid YAML, or has no name or description, or an empty body. Setup fails with the file's path and a next step. The
frontmatter is parsed as YAML, so `>` and `|` block-scalar descriptions register their text, not the marker.
