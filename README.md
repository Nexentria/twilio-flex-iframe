# Your custom Twilio Flex Plugin

Twilio Flex Plugins allow you to customize the appearance and behavior of [Twilio Flex](https://www.twilio.com/flex). If you want to learn more about the capabilities and how to use the API, check out our [Flex documentation](https://www.twilio.com/docs/flex).

## Setup

Make sure you have [Node.js](https://nodejs.org) as well as [`npm`](https://npmjs.com). We support Node >= 10.12 (and recommend the _even_ versions of Node). Afterwards, install the dependencies by running `npm install`:

```bash
cd 

# If you use npm
npm install
```

Next, please install the [Twilio CLI](https://www.twilio.com/docs/twilio-cli/quickstart) by running:

```bash
brew tap twilio/brew && brew install twilio
```

Finally, install the [Flex Plugin extension](https://github.com/twilio-labs/plugin-flex/tree/v1-beta) for the Twilio CLI:

```bash
twilio plugins:install @twilio-labs/plugin-flex
```

## Configuration

The CRM Container loads the en3 UI at `<en3 UI URL>/medical/inquiries`. Set the base URL (no
path) per Flex account in one of two ways. The first one set wins.

1. **Flex Configuration (runtime, no rebuild).** Use this when one built plugin is deployed to
   several accounts, or the URL changes without a redeploy. Read the current `ui_attributes`
   first: the POST replaces the whole object, so send the existing keys back with `en3_ui_url`
   added.

   ```bash
   curl -s https://flex-api.twilio.com/v1/Configuration -u "$TWILIO_ACCOUNT_SID:$TWILIO_AUTH_TOKEN"
   ```

   ```bash
   curl -X POST https://flex-api.twilio.com/v1/Configuration \
     -u "$TWILIO_ACCOUNT_SID:$TWILIO_AUTH_TOKEN" \
     -H "Content-Type: application/json" \
     -d '{"account_sid": "'"$TWILIO_ACCOUNT_SID"'", "ui_attributes": {"en3_ui_url": "https://<en3-ui-host>"}}'
   ```

   Agents pick it up on their next Flex page load.

2. **Build-time env var.** `FLEX_APP_EN3_UI_URL` is read when the plugin is built (`start`,
   `build`, `deploy`), from the shell, `.env`, or `.<profile>.env` for the active Twilio CLI
   profile (that file wins over `.env`). Copy `.env.example`. For example, with a `.STAGE.env`:

   ```bash
   twilio flex:plugins:deploy --profile=STAGE --changelog "..."
   ```

If neither is set, the CRM Container stays blank and the browser console logs an error.

## Development

Run `twilio flex:plugins --help` to see all the commands we currently support. For further details on Flex Plugins refer to our documentation on the [Twilio Docs](https://www.twilio.com/docs/flex/developer/plugins/cli) page.

