import { CapturedMessage } from "./types";

const sleep = (ms: number): Promise<void> =>
    new Promise((resolve) => setTimeout(resolve, ms));

export class MessageBuffer {
    private readonly messages: CapturedMessage[] = [];
    private readonly now: () => number;

    constructor(now: () => number = Date.now) {
        this.now = now;
    }

    public push(data: string): void {
        this.messages.push({
            data,
            receivedAt: this.now(),
        });
    }

    public getAll(): CapturedMessage[] {
        return [...this.messages];
    }

    public async collectForWindow(timeoutMs: number): Promise<CapturedMessage[]> {
        const start = this.now();
        await sleep(timeoutMs);
        const end = this.now();

        return this.messages.filter(
            (message) =>
                message.receivedAt >= start && message.receivedAt <= end
        );
    }
}
