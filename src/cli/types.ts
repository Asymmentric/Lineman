import { LinemanCollection, StepDefinition, StepRunResult } from "../runner/types";

export interface StepPrintContext {
    collection: LinemanCollection;
    itemIndex: number;
    step: StepRunResult;
}

export type StepResolver = (
    collection: LinemanCollection,
    itemIndex: number,
    step: StepRunResult
) => StepDefinition | undefined;
