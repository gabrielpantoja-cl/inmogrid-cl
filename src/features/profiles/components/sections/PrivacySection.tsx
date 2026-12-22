import { CheckboxField, FormSection } from '../FormSection';
import type { ProfileFormData } from '../../types';

interface Props {
  formData: ProfileFormData;
  onChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
}

export function PrivacySection({ formData, onChange }: Props) {
  return (
    <FormSection title="Privacidad">
      <div className="space-y-4">
        <CheckboxField
          id="isPublicProfile"
          name="isPublicProfile"
          label="Mostrar mi perfil en el directorio y en Google"
          checked={formData.isPublicProfile}
          onChange={onChange}
          hint="Si lo ocultas, solo tú podrás ver tu perfil. Tus hilos y comentarios del foro seguirán visibles con tu nombre, y Google puede tardar unas semanas en quitar la página."
        />
        <CheckboxField
          id="showContact"
          name="showContact"
          label="Mostrar mis datos de contacto"
          checked={formData.showContact}
          onChange={onChange}
          hint="Tu LinkedIn se muestra a todos. Tu teléfono y tu email de contacto, solo a quienes inicien sesión. Tu dirección no se publica."
        />
      </div>
    </FormSection>
  );
}
