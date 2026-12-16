export type Tema = "sistema" | "claro" | "oscuro";
export const CLAVE_TEMA = "tema";

/** Va en el <head> y corre antes del primer pintado: así no parpadea el tema claro al cargar. */
export const SCRIPT_TEMA = `try{var t=localStorage.getItem("${CLAVE_TEMA}");if(t==="claro"||t==="oscuro")document.documentElement.dataset.tema=t}catch(e){}`;
