import * as Flex from "@twilio/flex-ui";

const EN3_INQUIRIES_PATH = "/medical/inquiries";

type En3UiAttributes = { en3_ui_url?: string };

/**
 * This function returns the en3 inquiries page URL for the CRM Container, built from the Flex
 * Configuration `ui_attributes.en3_ui_url` of the account, else the build's `FLEX_APP_EN3_UI_URL`.
 * https://www.twilio.com/docs/flex/developer/plugins/environment-variables
 */
export function getEn3InquiriesUrl(manager: Flex.Manager): string | undefined {
  const uiAttributes = manager.serviceConfiguration.ui_attributes as En3UiAttributes;
  const baseUrl = uiAttributes.en3_ui_url || process.env.FLEX_APP_EN3_UI_URL;
  return baseUrl && `${baseUrl.replace(/\/+$/, "")}${EN3_INQUIRIES_PATH}`;
}
