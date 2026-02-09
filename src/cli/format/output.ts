import {
    CollectionRunResult,
    LinemanCollection,
    StepDefinition,
    StepRunResult,
} from "../../runner/types";
import { StepPrintContext, StepResolver } from "../types";
import { accent, failure, info, strong, subtle, success, warning } from "../utils/colors";

const getStepDefinition: StepResolver = (
    collection,
    itemIndex,
    step
): StepDefinition | undefined => collection.item[itemIndex]?.request?.steps?.[step.index];

const printStepResult = ({ collection, itemIndex, step }: StepPrintContext): void => {
    const definition = getStepDefinition(collection, itemIndex, step);

    if (step.kind === "invalid") {
        const message = step.errors[0]?.message ?? "Step failed";
        console.log(`   ${failure(`STEP ${step.index + 1}: invalid ✗`)}`);
        console.log(`      ${failure("↳")} ${warning(message)}`);
        return;
    }

    if (step.kind === "send" || step.kind === "send+receive") {
        const data = definition?.send?.data ?? "[no message]";
        if (step.sendResult?.status === "passed") {
            console.log(`   ${accent("SEND:")} ${data}`);
        } else {
            const message = step.errors[0]?.message ?? "Step failed";
            console.log(`   ${failure("SEND:")} ${data} ${failure("✗")}`);
            console.log(`      ${failure("↳")} ${warning(message)}`);
        }
    }

    if (step.kind === "receive" || step.kind === "send+receive") {
        const expected = definition?.receive?.data ?? "[no expected data]";
        const received =
            step.receiveResult?.matchedMessage ??
            step.receiveResult?.expectedData ??
            "[message matched]";
        if (step.receiveResult?.status === "passed") {
            console.log(`   ${success("RECEIVE:")} ${received} ${success("✓")}`);
        } else {
            const message = step.errors[0]?.message ?? "Step failed";
            console.log(`   ${failure("RECEIVE:")} ${expected} ${failure("✗")}`);
            console.log(`      ${failure("↳")} ${warning(message)}`);
        }
    }
};

export const printRunOutput = (
    collection: LinemanCollection,
    result: CollectionRunResult
): void => {
    const collectionName = collection.info?.name ?? "Unnamed Collection";
    console.log(`${strong(info("Running collection:"))} ${strong(collectionName)}`);
    console.log("");

    result.items.forEach((itemResult, itemIndex) => {
        console.log(`${accent("→")} ${strong(itemResult.itemName)}`);
        console.log(`   ${subtle("Connecting to")} ${info(itemResult.url)}`);
        itemResult.steps.forEach((step: StepRunResult) =>
            printStepResult({ collection, itemIndex, step })
        );

        if (itemResult.status === "passed") {
            console.log("");
            console.log(`${success("✓")} ${success(`${itemResult.itemName} passed`)}`);
        } else {
            console.log("");
            console.log(`${failure("✗")} ${failure(`${itemResult.itemName} failed`)}`);
        }
        console.log("");
    });

    console.log(strong("Summary:"));
    console.log(
        `${success(`${result.passedItems} passed`)}, ${failure(
            `${result.failedItems} failed`
        )}`
    );
};
