import { profileUpdateSchema } from './profile';

describe('profileUpdateSchema', () => {
  it('acepta los permisos de privacidad y no inventa los ausentes', () => {
    expect(profileUpdateSchema.parse({ showContact: true, isPublicProfile: false })).toEqual({
      showContact: true,
      isPublicProfile: false,
    });
    expect(profileUpdateSchema.parse({})).toEqual({});
  });

  it('rechaza permisos no booleanos y descarta campos ajenos como role', () => {
    expect(profileUpdateSchema.safeParse({ showContact: 'true' }).success).toBe(false);
    expect(profileUpdateSchema.parse({ role: 'admin' })).toEqual({});
  });
});
