// Boots the whole app on a spare port and calls the gRPC health check.
// Needs Postgres (DATABASE_URL, with the rag-db-schema migrations applied) and Redis, as in .env.
import 'dotenv/config';
import * as grpc from '@grpc/grpc-js';
import * as protoLoader from '@grpc/proto-loader';
import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { join } from 'node:path';
import { AppModule } from 'src/app/app.module';
import { setupMicroservices } from 'src/app/common/bootstrap/microservices.setup';

const PORT = 50059;

type HealthClient = grpc.Client & {
  check(
    req: object,
    cb: (err: grpc.ServiceError | null, res: { status: string }) => void,
  ): void;
};

describe('HealthCheckService (e2e)', () => {
  let app: INestApplication;
  let client: HealthClient;

  beforeAll(async () => {
    process.env.GRPC_URL = `127.0.0.1:${PORT}`;
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleRef.createNestApplication();
    await setupMicroservices(app);
    await app.init();

    const def = protoLoader.loadSync(
      join(
        __dirname,
        '..',
        'src',
        'app',
        'common-proto',
        'proto',
        'health',
        'grpc-health-check.proto',
      ),
      { keepCase: false, enums: String, defaults: true },
    );
    const pkg = grpc.loadPackageDefinition(def) as unknown as {
      healthcheck: {
        HealthCheckService: new (...a: unknown[]) => HealthClient;
      };
    };
    client = new pkg.healthcheck.HealthCheckService(
      `127.0.0.1:${PORT}`,
      grpc.credentials.createInsecure(),
    );
  });

  afterAll(async () => {
    client?.close();
    await app?.close();
  });

  it('reports SERVING', async () => {
    const res = await new Promise<{ status: string }>((resolve, reject) =>
      client.check({ service: '' }, (err, out) =>
        err ? reject(err) : resolve(out),
      ),
    );
    expect(res.status).toBe('SERVING');
  });
});
