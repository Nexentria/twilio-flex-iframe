import { FlexPlugin } from "@twilio/flex-plugin";
import * as Flex from "@twilio/flex-ui";
import { getEn3InquiriesUrl } from "./config";
import { crmBridge } from "./services/CRMBridgeService";
import { FlexEvents } from "./types/messages";

const PLUGIN_NAME = "En3FlexPlugin";

export default class En3FlexPlugin extends FlexPlugin {
  constructor() {
    super(PLUGIN_NAME);
  }

  async init(flex: typeof Flex, manager: Flex.Manager) {
    // Register message listener for Angular app events
    window.addEventListener("message", this.handleAngularMessage);

    const en3InquiriesUrl = getEn3InquiriesUrl(manager);
    if (!en3InquiriesUrl) {
      console.error(
        `[${PLUGIN_NAME}] en3 UI URL not configured: set ui_attributes.en3_ui_url or FLEX_APP_EN3_UI_URL`,
      );
    }
    // An empty iframe src would load Flex itself inside the CRM Container.
    flex.CRMContainer.defaultProps.uriCallback = () =>
      en3InquiriesUrl ?? "about:blank";

    flex.AgentDesktopView.defaultProps.panel2ViewProps = {
      showCRMContainer: true,
    };

    // ──────────────────────────────────────────────────────────────────────
    // Send task data to Angular via postMessage on task accept, outgoing call via Flex
    // ──────────────────────────────────────────────────────────────────────
    const workerClient = manager.workerClient;
    const notifyAngularOfTask = (task: Flex.ITask | undefined) => {
      if (!task) return;

      crmBridge.send({
        type:
          task?.attributes?.direction === "inbound"
            ? FlexEvents.TASK_SELECTED
            : FlexEvents.OUTBOUND_CALL_ENDED,
        agent: {
          ...workerClient?.attributes,
          workerSid: task.workerSid,
        },
        task: { ...task.attributes, sid: task.taskSid },
      });
    };

    // Listen for task acceptance (agent accepts new inbound task)
    flex.Actions.addListener("afterAcceptTask", (payload) => {
      if (payload.task.attributes?.direction === "inbound") {
        notifyAngularOfTask(payload.task);
      }
    });

    // Triggers after a call wraps up
    manager.events.addListener("taskWrapup", (task: Flex.ITask) => {
      if (task.attributes?.direction !== "outbound") return;
      notifyAngularOfOutboundCallEnd(task);
    });

    // ──────────────────────────────────────────────────────────────────────
    // Outbound pickup tracking (supports the taskWrapup listener above)
    // ──────────────────────────────────────────────────────────────────────
    // en3 only creates a call record once the customer answers (inf-cc's
    // ExecuteOutgoing.on_reservation_wrapup requires conference.participants.customer).
    // Notifying Angular for a call that never connected sends it looking for a
    // record that will never exist, so we track pickup and gate on it below.
    const outboundTasksWithPickup = new Set<string>();

    // `connecting` is the only reliable signal — `status` defaults to "joined"
    // even before the customer answers.
    const hasCustomerPickedUp = (task: Flex.ITask): boolean =>
      (task.conference?.participants ?? []).some(
        (participant) =>
          participant.participantType === "customer" &&
          participant.status === "joined" &&
          !participant.connecting,
      );

    // Latched live, not read at hangup time — the customer participant is
    // already gone from the conference by the time the call ends.
    // https://www.twilio.com/docs/flex/developer/ui/redux
    manager.store.subscribe(() => {
      manager.store.getState().flex.worker.tasks.forEach((task) => {
        if (task.attributes?.direction !== "outbound") return;
        if (outboundTasksWithPickup.has(task.taskSid)) return;
        if (!hasCustomerPickedUp(task)) return;

        console.log(
          `[${PLUGIN_NAME}] Customer picked up outbound call`,
          task.taskSid,
        );
        outboundTasksWithPickup.add(task.taskSid);
      });
    });

    function notifyAngularOfOutboundCallEnd(task: Flex.ITask) {
      const pickedUp =
        outboundTasksWithPickup.has(task.taskSid) || hasCustomerPickedUp(task);
      outboundTasksWithPickup.delete(task.taskSid);

      if (!pickedUp) {
        console.log(
          `[${PLUGIN_NAME}] Outbound call ended without a pickup, ` +
            "no en3 call task will be created — skipping OUTBOUND_CALL_ENDED",
          task.taskSid,
        );
        return;
      }

      notifyAngularOfTask(task);
    }

    // Canceled outbound attempts skip wrapup entirely — clear their latch here.
    manager.events.addListener("taskCompleted", (task: Flex.ITask) => {
      outboundTasksWithPickup.delete(task.taskSid);
    });
  }

  handleAngularMessage = (event: MessageEvent) => {
    if (event.data?.type !== FlexEvents.MAKE_OUTBOUND_CALL) return;

    const { destination, task_id, case_id, from } = event.data.payload;
    if (!destination) {
      console.error(
        `[${PLUGIN_NAME}] Missing destination in OUTBOUND_CALL message`,
      );
      return;
    }

    console.log(
      `[${PLUGIN_NAME}] Starting outbound call to:`,
      destination,
      "from:",
      from,
    );

    Flex.Actions.invokeAction("StartOutboundCall", {
      destination,
      callerId: from,
      taskAttributes: {
        name: destination,
        type: "outbound",
        initiatedFrom: "en3",
        ...(task_id && { task_id }),
        ...(case_id && { case_id }),
      },
    }).catch((err) => {
      console.error(
        `[${PLUGIN_NAME}] StartOutboundCall failed`,
        err,
      );
    });
  };
}