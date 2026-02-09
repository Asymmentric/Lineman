#!/usr/bin/env node

import { runCommand } from "./commands/run";
import { printUsageError } from "./utils/errors";

export const main = async (argv: string[]): Promise<number> => {
    const [command, filePath] = argv;

    if (!command) {
        return printUsageError("collection file required");
    }

    if (command !== "run") {
        return printUsageError(`unknown command "${command}"`);
    }

    if (!filePath) {
        return printUsageError("collection file required");
    }

    return runCommand(filePath);
};

if (require.main === module) {
    void main(process.argv.slice(2)).then((code) => {
        process.exitCode = code;
    });
}
