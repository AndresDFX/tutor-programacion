import { defineAuth } from "@aws-amplify/backend";

/** Inicio de sesión con correo (Cognito). Cada estudiante solo ve sus propios intentos. */
export const auth = defineAuth({
  loginWith: { email: true },
});
