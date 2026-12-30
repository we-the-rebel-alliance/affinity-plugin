# Errors

Every failure reads `CODE: What happened. Next step: What to do.` The code is stable, so a script can branch on it; the
next step says what a person can do now.

The full table of codes is generated from the contract into the [README](https://github.com/we-the-rebel-alliance/affinity-plugin#errors),
one line for each.

## The common ones

- **`NEEDS_SIGN_IN`**: the alias's MCP server has no sign-in. Open `/mcps`, choose that server (`affinity`,
  `affinity-work`, …) and sign in, or run `opencode mcp auth <server>`, then call again.
- **`ACCOUNT_REQUIRED`**: more than one alias is configured and the call named none. Pass `account`; the refusal's next
  step lists the aliases. `ACCOUNT_UNKNOWN` means the alias is not one `options.accounts` declares.
- **`Unknown client_id` at sign-in**: an Affinity admin must add the host's Client ID Metadata Document URL (`options.oauth.clientId`) under Settings → Manage Apps → New App → Client URL (CIMD), or
  the alias's profile sets `clientId` to your organisation's own Public OAuth app.
- **`RATE_LIMITED`**: Affinity refused the call for a burst limit or the firm's shared monthly API quota. The numeric
  provider limits are unverified in this repository because it cites no vendor URL and retrieval date for them. Wait,
  do not retry in a loop, and ask an Affinity admin if it says the monthly quota.
- **`CURSOR_INVALID`**: a cursor belongs to the account and source that issued it. Pass it with the same `account`, or
  start again with `since`.
- **`HOST_UNTESTED`**: OpenCode is not the plugin's exact supported beta host (`2.6.7`). The plugin
  starts and reports untested status; install OpenCode `2.6.7` for the supported release.
- **`SCOPE_MISSING`**: the connection lacks the scope the call needs, or did not report a grant scope list. The refusal
  is raised before dispatch and carries the account alias and a shortfall `{ what, fix }`, such as `fix: "sign_in"` with
  the `mcp` scope for a change or `mcp.read` for a read. A sign-in with only `mcp.read` is limited to reads.
- **`PERMISSION_DENIED`** for a declined change: the answer carries the contract's final next step. Say nothing changed
  and do not ask again or look for another tool.
- **`INPUT_INVALID` from a preview**: the write needs more than the preview's 20 change lines. It is
  refused rather than having fields omitted; split the change into smaller calls.
- **`PLAN_INVALID` after a sign-in change**: the plan was previewed under another verified tenant, CRM user, account or
  credential revision, for example after reauthentication. Preview the action again for the current sign-in and commit
  the new `planId`; the old plan made no provider write.
- **`UNAVAILABLE`**: the provider could not be reached, or its answer was not the shape Affinity promises. A missing
  answer is unknown, never zero: an unanswered page is not an empty page. For a read, try again, then check the plugin's
  status. For a change commit that failed or timed out after dispatch, do not retry automatically: check Affinity for
  the change first and tell the person what is known.
- **A declined raw write**: a write follows `options.access` and OpenCode rules; `ask-changes` asks, `read-only`
  refuses, and the action shows more before you decide. When the person declines, say nothing changed and do not ask
  again or look for another tool.
- **`SCHEMA_VIOLATION` from setup**: a bundled `skills/<id>/SKILL.md` has invalid YAML, a missing name or description,
  or an empty body. The error names the file and the next step; fix the skill file, then reload the plugin. A `>` or
  `|` block-scalar description registers its text, not the marker.
- **An alias that stays in error**: its MCP server is missing, disabled or failed. Check `options.accounts`, then reload
  the plugin; `status` (`tools.affinity.status` in Code Mode) names the state and the next step.
