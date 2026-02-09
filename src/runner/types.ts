export type RunStatus = "passed" | "failed";

export interface LinemanCollectionInfo {
    name?: string;
    description?: string;
    schema?: string;
}

export interface LinemanUrl {
    raw: string;
    protocol?: string;
    host?: string[];
    path?: string[];
}

export interface LinemanHeader {
    key?: string;
    value?: string;
}

export interface SendStep {
    mode: "text";
    data: string;
}

export interface ReceiveAssertion {
    type: string;
    target: string;
    value: string;
}

export interface ReceiveStep {
    mode: "text";
    timeout?: number;
    data?: string;
    assertions?: ReceiveAssertion[];
}

export interface StepDefinition {
    send?: SendStep;
    receive?: ReceiveStep;
}

export interface RequestDefinition {
    url: LinemanUrl;
    headers?: LinemanHeader[];
    steps: StepDefinition[];
}

export interface CollectionItem {
    name: string;
    event?: unknown[];
    request: RequestDefinition;
}

export interface LinemanCollection {
    info?: LinemanCollectionInfo;
    item: CollectionItem[];
}

export interface RunOptions {
    defaultReceiveTimeoutMs?: number;
    now?: () => number;
}

export interface RunnerError {
    code: string;
    message: string;
    details?: unknown;
}

export interface SendResult {
    mode: "text";
    status: RunStatus;
    bytes: number;
}

export interface ReceiveCandidateResult {
    data: string;
    matchesExpectedData: boolean;
    assertionsPassed: boolean;
}

export interface AssertionResult {
    type: string;
    target: string;
    expected: string;
    actual: string;
    passed: boolean;
    error?: RunnerError;
}

export interface ReceiveResult {
    mode: "text";
    timeoutMs: number;
    status: RunStatus;
    expectedData?: string;
    assertionResults: AssertionResult[];
    candidatesEvaluated: number;
    matchedMessage?: string;
}

export type StepKind = "send" | "receive" | "send+receive" | "invalid";

export interface StepRunResult {
    index: number;
    kind: StepKind;
    status: RunStatus;
    startedAt: number;
    endedAt: number;
    durationMs: number;
    sendResult?: SendResult;
    receiveResult?: ReceiveResult;
    errors: RunnerError[];
}

export interface CapturedMessage {
    data: string;
    receivedAt: number;
}

export interface ItemRunResult {
    itemName: string;
    url: string;
    status: RunStatus;
    startedAt: number;
    endedAt: number;
    durationMs: number;
    steps: StepRunResult[];
    messagesCaptured: CapturedMessage[];
    errors: RunnerError[];
}

export interface CollectionRunResult {
    startedAt: number;
    endedAt: number;
    durationMs: number;
    totalItems: number;
    passedItems: number;
    failedItems: number;
    items: ItemRunResult[];
    errors: RunnerError[];
}
