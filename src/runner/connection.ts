import WebSocket from "ws";
import { LinemanHeader, RunnerError } from "./types";

export interface WsConnection {
    sendText(data: string): Promise<void>;
    close(): Promise<void>;
    onMessage(handler: (data: string) => void): void;
    onConnectionError(handler: (error: Error) => void): void;
    isOpen(): boolean;
}

const toHeaderObject = (
    headers: LinemanHeader[] | undefined
): Record<string, string> => {
    if (!headers || headers.length === 0) {
        return {};
    }

    return headers.reduce<Record<string, string>>((acc, header) => {
        if (!header.key || !header.value) {
            return acc;
        }

        acc[header.key] = header.value;
        return acc;
    }, {});
};

const normalizeMessage = (raw: WebSocket.RawData): string => {
    if (typeof raw === "string") {
        return raw;
    }

    if (Array.isArray(raw)) {
        return Buffer.concat(raw).toString("utf-8");
    }

    if (Buffer.isBuffer(raw)) {
        return raw.toString("utf-8");
    }

    if (raw instanceof ArrayBuffer) {
        return Buffer.from(raw).toString("utf-8");
    }

    return Buffer.from(raw).toString("utf-8");
};

export const connectWebSocket = async (
    url: string,
    headers?: LinemanHeader[]
): Promise<WsConnection> => {
    const socket = new WebSocket(url, { headers: toHeaderObject(headers) });

    await new Promise<void>((resolve, reject) => {
        const onOpen = (): void => {
            cleanup();
            resolve();
        };

        const onError = (error: Error): void => {
            cleanup();
            reject(error);
        };

        const cleanup = (): void => {
            socket.off("open", onOpen);
            socket.off("error", onError);
        };

        socket.once("open", onOpen);
        socket.once("error", onError);
    });

    return {
        sendText(data: string) {
            return new Promise<void>((resolve, reject) => {
                if (socket.readyState !== WebSocket.OPEN) {
                    reject(
                        new Error("WebSocket is not open while sending message")
                    );
                    return;
                }

                socket.send(data, (error?: Error) => {
                    if (error) {
                        reject(error);
                        return;
                    }

                    resolve();
                });
            });
        },
        close() {
            return new Promise<void>((resolve) => {
                if (
                    socket.readyState === WebSocket.CLOSED ||
                    socket.readyState === WebSocket.CLOSING
                ) {
                    resolve();
                    return;
                }

                socket.once("close", () => resolve());
                socket.close();
            });
        },
        onMessage(handler: (data: string) => void) {
            socket.on("message", (data: WebSocket.RawData) => {
                handler(normalizeMessage(data));
            });
        },
        onConnectionError(handler: (error: Error) => void) {
            socket.on("error", handler);
        },
        isOpen() {
            return socket.readyState === WebSocket.OPEN;
        },
    };
};

export const toConnectionError = (
    message: string,
    details?: unknown
): RunnerError => ({
    code: "CONNECTION_ERROR",
    message,
    details,
});
