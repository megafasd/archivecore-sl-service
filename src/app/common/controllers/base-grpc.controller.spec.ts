import { RpcException } from '@nestjs/microservices';
import { ListDocumentsDto } from 'src/app/modules/knowledge-domain/document/domain/dto/list-documents.dto';
import { CreateMessageDto } from 'src/app/modules/conversation-domain/message/domain/dto/create-message.dto';
import { BaseGrpcController } from './base-grpc.controller';

class TestController extends BaseGrpcController {
  run<T extends object>(cls: new () => T, data: object) {
    return this.validateAndTransform(cls, data);
  }
}

describe('BaseGrpcController.validateAndTransform', () => {
  const controller = new TestController();

  it('treats proto3 defaults (0, "") as unset', async () => {
    const dto = await controller.run(ListDocumentsDto, {
      page: 0,
      limit: 0,
      scope: '',
      conversationId: '',
    });
    expect(dto).toMatchObject({ page: 1, limit: 100 });
    expect(dto.scope).toBeUndefined();
    expect(dto.conversationId).toBeUndefined();
  });

  it('keeps a message personality and treats "" as unset', async () => {
    const base = {
      conversationId: '0192f3a0-0000-7000-8000-0000000000c1',
      role: 'assistant',
      content: 'x',
      promptTokens: 0,
      completionTokens: 0,
    };
    const set = await controller.run(CreateMessageDto, {
      ...base,
      personality: 'ultron',
    });
    expect(set.personality).toBe('ultron');
    const unset = await controller.run(CreateMessageDto, {
      ...base,
      personality: '',
    });
    expect(unset.personality).toBeUndefined();
  });

  it('rejects a page larger than 100', async () => {
    await expect(
      controller.run(ListDocumentsDto, { page: 1, limit: 101 }),
    ).rejects.toThrow(/limit/);
  });

  it('reports every failed field as INVALID_ARGUMENT', async () => {
    const err = await controller
      .run(CreateMessageDto, {
        conversationId: 'nope',
        role: 'robot',
        content: 'x',
        citationsJson: '{bad',
        promptTokens: 0,
        completionTokens: 0,
      })
      .catch((e: unknown) => e);
    expect(err).toBeInstanceOf(RpcException);
    const { code, message } = (err as RpcException).getError() as {
      code: number;
      message: string;
    };
    expect(code).toBe(3);
    expect(message).toMatch(/conversationId/);
    expect(message).toMatch(/role/);
    expect(message).toMatch(/citationsJson/);
  });
});
