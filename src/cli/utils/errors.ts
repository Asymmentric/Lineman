import { RunnerError } from "../../runner/types";
import { failure, warning } from "./colors";

export const USAGE = "Usage: lineman run <file>";

export const printUsageError = (message: string): number => {
    console.error(failure(`Error: ${message}`));
    console.error(warning(USAGE));
    return 1;
};

export const printRunnerErrors = (errors: RunnerError[]): number => {
    for (const error of errors) {
        console.error(
            `${failure("Error")} ${warning(`[${error.code}]`)}: ${error.message}`
        );
    }

    return 1;
};
