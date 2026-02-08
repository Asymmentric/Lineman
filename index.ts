import express from "express";
import NotFoundError from "./src/utils/errors/404notFound";
import { ErrorHandler } from "./src/utils/errors/errorHandler";

class Server {
    private app = express();
    private port: number;

    constructor(port: number) {
        this.port = port;
    }

    private config() {
        this.app.use(express.json({ limit: "50mb" }));
        this.app.use(express.urlencoded({ limit: "50mb" }));
    }

    private router() {
        this.app.use("/ping", (req, res) => {
            res.status(200).json({ message: "pong" });
        });

        this.app.use((request, response, next) => {
            console.info(request.url);
            next(new NotFoundError());
        });

        this.app.use(ErrorHandler as any);
    }

    public async start() {
        this.config();
        this.router();

        this.app.listen(this.port, () => {
            console.log(`Server running on port ${this.port}`);
        });
    }
}

const server = new Server(9000);
server.start();
