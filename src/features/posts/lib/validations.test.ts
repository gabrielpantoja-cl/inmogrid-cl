/** @jest-environment node */
import { createPostSchema, updatePostSchema } from './validations';

describe('updatePostSchema', () => {
  it('no inyecta defaults en un update parcial', () => {
    expect(updatePostSchema.parse({ title: 'Nuevo' })).toEqual({ title: 'Nuevo' });
  });

  it('crear sí aplica los defaults', () => {
    expect(createPostSchema.parse({ title: 'A', content: 'B' })).toMatchObject({ published: false, tags: [] });
  });
});
