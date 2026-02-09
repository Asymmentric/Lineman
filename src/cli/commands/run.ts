import fs from "fs/promises";
import path from "path";
import { runCollection } from "../../runner";
import { LinemanCollection } from "../../runner/types";
import { printRunOutput } from "../format/output";
import { printRunnerErrors, printUsageError } from "../utils/errors";
import { failure } from "../utils/colors";

export const runCommand = async (collectionPathArg: string): Promise<number> => {
    const resolvedPath = path.resolve(collectionPathArg);

    let fileContents: string;
    try {
        fileContents = await fs.readFile(resolvedPath, "utf-8");
    } catch {
        return printUsageError(`collection file not found: ${collectionPathArg}`);
    }

    let collection: LinemanCollection;
    try {
        collection = JSON.parse(fileContents) as LinemanCollection;
    } catch {
        console.error(
            failure(`Error: invalid collection JSON in ${collectionPathArg}`)
        );
        return 1;
    }

    const result = await runCollection(collection);
    if (result.errors.length > 0) {
        return printRunnerErrors(result.errors);
    }

    printRunOutput(collection, result);
    return result.failedItems > 0 ? 1 : 0;
};
