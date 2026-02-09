import {
    AssertionResult,
    ReceiveAssertion,
    RunnerError,
    RunStatus,
} from "./types";

interface AssertionEvaluation {
    status: RunStatus;
    results: AssertionResult[];
    errors: RunnerError[];
}

const toAssertionError = (
    message: string,
    details?: unknown
): RunnerError => ({
    code: "ASSERTION_ERROR",
    message,
    details,
});

export const evaluateAssertions = (
    payload: string,
    assertions: ReceiveAssertion[] | undefined
): AssertionEvaluation => {
    if (!assertions || assertions.length === 0) {
        return { status: "passed", results: [], errors: [] };
    }

    const results: AssertionResult[] = [];
    const errors: RunnerError[] = [];

    for (const assertion of assertions) {
        if (assertion.type !== "equals" || assertion.target !== "data") {
            const error = toAssertionError("Unsupported assertion", assertion);
            errors.push(error);
            results.push({
                type: assertion.type,
                target: assertion.target,
                expected: assertion.value,
                actual: payload,
                passed: false,
                error,
            });
            continue;
        }

        const passed = payload === assertion.value;
        if (!passed) {
            errors.push(
                toAssertionError("Assertion failed", {
                    expected: assertion.value,
                    actual: payload,
                    type: assertion.type,
                    target: assertion.target,
                })
            );
        }

        results.push({
            type: assertion.type,
            target: assertion.target,
            expected: assertion.value,
            actual: payload,
            passed,
        });
    }

    return {
        status: errors.length === 0 ? "passed" : "failed",
        results,
        errors,
    };
};
