import { evaluateAssertions } from "./assertions";
import { connectWebSocket, toConnectionError, WsConnection } from "./connection";
import { MessageBuffer } from "./message-buffer";
import {
    CollectionItem,
    CollectionRunResult,
    ItemRunResult,
    LinemanCollection,
    ReceiveResult,
    RunOptions,
    RunnerError,
    SendResult,
    StepDefinition,
    StepKind,
    StepRunResult,
} from "./types";

const DEFAULT_RECEIVE_TIMEOUT_MS = 5000;

const makeError = (
    code: string,
    message: string,
    details?: unknown
): RunnerError => ({
    code,
    message,
    details,
});

const getStepKind = (step: StepDefinition): StepKind => {
    if (step.send && step.receive) {
        return "send+receive";
    }
    if (step.send) {
        return "send";
    }
    if (step.receive) {
        return "receive";
    }
    return "invalid";
};

const validateCollection = (collection: LinemanCollection): RunnerError[] => {
    const errors: RunnerError[] = [];

    if (!collection || typeof collection !== "object") {
        errors.push(makeError("COLLECTION_INVALID", "Collection must be an object"));
        return errors;
    }

    if (!Array.isArray(collection.item)) {
        errors.push(makeError("COLLECTION_INVALID", "Collection.item must be an array"));
    }

    return errors;
};

const validateSendStep = (step: StepDefinition): RunnerError[] => {
    if (!step.send) {
        return [];
    }

    const errors: RunnerError[] = [];

    if (step.send.mode !== "text") {
        errors.push(
            makeError("STEP_VALIDATION_ERROR", "send.mode must be 'text'", {
                mode: step.send.mode,
            })
        );
    }

    if (typeof step.send.data !== "string") {
        errors.push(
            makeError("STEP_VALIDATION_ERROR", "send.data must be a string", {
                data: step.send.data,
            })
        );
    }

    return errors;
};

const validateReceiveStep = (
    step: StepDefinition,
    timeoutMs: number
): RunnerError[] => {
    if (!step.receive) {
        return [];
    }

    const errors: RunnerError[] = [];

    if (step.receive.mode !== "text") {
        errors.push(
            makeError("STEP_VALIDATION_ERROR", "receive.mode must be 'text'", {
                mode: step.receive.mode,
            })
        );
    }

    if (!Number.isFinite(timeoutMs) || timeoutMs <= 0) {
        errors.push(
            makeError(
                "STEP_VALIDATION_ERROR",
                "receive.timeout must be a positive number",
                { timeout: step.receive.timeout }
            )
        );
    }

    if (
        step.receive.data !== undefined &&
        typeof step.receive.data !== "string"
    ) {
        errors.push(
            makeError("STEP_VALIDATION_ERROR", "receive.data must be a string", {
                data: step.receive.data,
            })
        );
    }

    if (
        step.receive.assertions !== undefined &&
        !Array.isArray(step.receive.assertions)
    ) {
        errors.push(
            makeError(
                "STEP_VALIDATION_ERROR",
                "receive.assertions must be an array",
                { assertions: step.receive.assertions }
            )
        );
    }

    return errors;
};

const sendMessage = async (
    connection: WsConnection | null,
    step: StepDefinition
): Promise<{ result?: SendResult; errors: RunnerError[] }> => {
    if (!step.send) {
        return { errors: [] };
    }

    if (!connection) {
        return {
            errors: [
                makeError(
                    "CONNECTION_UNAVAILABLE",
                    "WebSocket connection is unavailable for send step"
                ),
            ],
        };
    }

    try {
        await connection.sendText(step.send.data);
        return {
            result: {
                mode: "text",
                status: "passed",
                bytes: Buffer.byteLength(step.send.data, "utf-8"),
            },
            errors: [],
        };
    } catch (error) {
        return {
            errors: [
                makeError("SEND_FAILED", "Failed to send WebSocket message", error),
            ],
        };
    }
};

const receiveMessage = async (
    connection: WsConnection | null,
    step: StepDefinition,
    messageBuffer: MessageBuffer,
    defaultReceiveTimeoutMs: number
): Promise<{ result?: ReceiveResult; errors: RunnerError[] }> => {
    if (!step.receive) {
        return { errors: [] };
    }

    if (!connection) {
        return {
            errors: [
                makeError(
                    "CONNECTION_UNAVAILABLE",
                    "WebSocket connection is unavailable for receive step"
                ),
            ],
        };
    }

    const timeoutMs = step.receive.timeout ?? defaultReceiveTimeoutMs;
    const messages = await messageBuffer.collectForWindow(timeoutMs);

    const candidateAssertionResults: ReceiveResult["assertionResults"] = [];
    const candidateErrors: RunnerError[] = [];

    for (const message of messages) {
        const expectedDataMatched =
            step.receive.data === undefined || message.data === step.receive.data;
        const assertionEval = evaluateAssertions(
            message.data,
            step.receive.assertions
        );
        candidateAssertionResults.push(...assertionEval.results);

        if (expectedDataMatched && assertionEval.status === "passed") {

            return {
                result: {
                    mode: "text",
                    timeoutMs,
                    status: "passed",
                    expectedData: step.receive.data,
                    assertionResults: assertionEval.results,
                    candidatesEvaluated: messages.length,
                    matchedMessage: message.data,
                },
                errors: [],
            };
        }

        candidateErrors.push(...assertionEval.errors);
    }

    const noMessages = messages.length === 0;
    const timeoutError = noMessages
        ? makeError(
              "RECEIVE_TIMEOUT",
              `No matching message received within ${timeoutMs}ms`
          )
        : makeError(
              "RECEIVE_ASSERTION_FAILED",
              "Messages were received, but none matched expected receive criteria"
          );

    return {
        result: {
            mode: "text",
            timeoutMs,
            status: "failed",
            expectedData: step.receive.data,
            assertionResults: candidateAssertionResults,
            candidatesEvaluated: messages.length,
        },
        errors: [timeoutError, ...candidateErrors],
    };
};

const executeStep = async (
    step: StepDefinition,
    stepIndex: number,
    connection: WsConnection | null,
    messageBuffer: MessageBuffer,
    now: () => number,
    defaultReceiveTimeoutMs: number
): Promise<StepRunResult> => {
    const startedAt = now();
    const kind = getStepKind(step);
    const errors: RunnerError[] = [];

    if (kind === "invalid") {
        const endedAt = now();
        return {
            index: stepIndex,
            kind,
            status: "failed",
            startedAt,
            endedAt,
            durationMs: endedAt - startedAt,
            errors: [
                makeError(
                    "STEP_VALIDATION_ERROR",
                    "Step must contain send, receive, or both"
                ),
            ],
        };
    }

    const timeoutMs = step.receive?.timeout ?? defaultReceiveTimeoutMs;
    errors.push(...validateSendStep(step), ...validateReceiveStep(step, timeoutMs));

    let sendResult: SendResult | undefined;
    let receiveResult: ReceiveResult | undefined;

    if (errors.length === 0 && step.send) {
        const sendExecution = await sendMessage(connection, step);
        if (sendExecution.result) {
            sendResult = sendExecution.result;
        }
        errors.push(...sendExecution.errors);
    }

    const canRunReceive =
        step.receive && (step.send === undefined || errors.length === 0);
    if (errors.length === 0 && canRunReceive) {
        const receiveExecution = await receiveMessage(
            connection,
            step,
            messageBuffer,
            defaultReceiveTimeoutMs
        );
        if (receiveExecution.result) {
            receiveResult = receiveExecution.result;
        }
        errors.push(...receiveExecution.errors);
    }

    const endedAt = now();
    return {
        index: stepIndex,
        kind,
        status: errors.length === 0 ? "passed" : "failed",
        startedAt,
        endedAt,
        durationMs: endedAt - startedAt,
        sendResult,
        receiveResult,
        errors,
    };
};

const executeItem = async (
    item: CollectionItem,
    now: () => number,
    defaultReceiveTimeoutMs: number
): Promise<ItemRunResult> => {
    const startedAt = now();
    const steps = Array.isArray(item.request?.steps) ? item.request.steps : [];
    const messages = new MessageBuffer(now);
    const stepResults: StepRunResult[] = [];
    const itemErrors: RunnerError[] = [];
    const itemUrl = item.request?.url?.raw;

    if (typeof itemUrl !== "string" || itemUrl.length === 0) {
        itemErrors.push(
            makeError(
                "ITEM_VALIDATION_ERROR",
                "Item request.url.raw must be a non-empty string"
            )
        );
    }

    if (!Array.isArray(item.request?.steps)) {
        itemErrors.push(
            makeError("ITEM_VALIDATION_ERROR", "Item request.steps must be an array")
        );
    }

    let connection: WsConnection | null = null;

    if (itemErrors.length === 0) {
        try {
            connection = await connectWebSocket(itemUrl, item.request.headers);
            connection.onMessage((data) => messages.push(data));
            connection.onConnectionError((error) => {
                itemErrors.push(
                    toConnectionError(
                        "WebSocket runtime error while executing item",
                        error
                    )
                );
            });
        } catch (error) {
            itemErrors.push(
                toConnectionError("Failed to establish WebSocket connection", error)
            );
        }
    }

    for (let index = 0; index < steps.length; index += 1) {
        const stepResult = await executeStep(
            steps[index],
            index,
            connection,
            messages,
            now,
            defaultReceiveTimeoutMs
        );
        stepResults.push(stepResult);
    }

    if (connection) {
        try {
            await connection.close();
        } catch (error) {
            itemErrors.push(
                toConnectionError("Failed to close WebSocket connection", error)
            );
        }
    }

    const endedAt = now();
    const failedSteps = stepResults.some((step) => step.status === "failed");
    return {
        itemName: item.name,
        url: itemUrl ?? "",
        status: failedSteps || itemErrors.length > 0 ? "failed" : "passed",
        startedAt,
        endedAt,
        durationMs: endedAt - startedAt,
        steps: stepResults,
        messagesCaptured: messages.getAll(),
        errors: itemErrors,
    };
};

export const runCollection = async (
    collection: LinemanCollection,
    options: RunOptions = {}
): Promise<CollectionRunResult> => {
    const now = options.now ?? Date.now;
    const defaultReceiveTimeoutMs =
        options.defaultReceiveTimeoutMs ?? DEFAULT_RECEIVE_TIMEOUT_MS;

    const startedAt = now();
    const validationErrors = validateCollection(collection);
    const items: ItemRunResult[] = [];

    if (validationErrors.length > 0) {
        const endedAt = now();
        return {
            startedAt,
            endedAt,
            durationMs: endedAt - startedAt,
            totalItems: 0,
            passedItems: 0,
            failedItems: 0,
            items: [],
            errors: validationErrors,
        };
    }

    for (const item of collection.item) {
        const result = await executeItem(item, now, defaultReceiveTimeoutMs);
        items.push(result);
    }

    const endedAt = now();
    const passedItems = items.filter((item) => item.status === "passed").length;
    const failedItems = items.length - passedItems;

    return {
        startedAt,
        endedAt,
        durationMs: endedAt - startedAt,
        totalItems: items.length,
        passedItems,
        failedItems,
        items,
        errors: [],
    };
};
