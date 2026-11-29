import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { CreateDocumentDto } from './create-document.dto';

const errorsFor = async (modality: string) =>
  validate(
    plainToInstance(CreateDocumentDto, {
      filename: 'a',
      mime: 'x',
      modality,
      scope: 'library',
      sizeBytes: 1,
    }),
  );

describe('CreateDocumentDto', () => {
  it.each(['text', 'audio', 'video', 'image'])(
    'accepts the %s modality (the database allows it too)',
    async (modality) => {
      expect(await errorsFor(modality)).toEqual([]);
    },
  );

  it('refuses an unknown modality', async () => {
    const errors = await errorsFor('hologram');
    expect(errors.map((e) => e.property)).toEqual(['modality']);
  });
});
