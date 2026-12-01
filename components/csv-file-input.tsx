"use client";

/** Lo que admiten las acciones de importar (el servidor lo vuelve a comprobar). */
export const MAX_CSV_BYTES = 512 * 1024;

/**
 * Campo de archivo CSV que avisa antes de enviar si el archivo pesa demasiado. Sin esto, un archivo de más de
 * 1 MB llega al límite de Next y la persona solo ve un error genérico.
 */
export function CsvFileInput({ id }: { id: string }) {
  return (
    <input id={id} name="file" type="file" accept=".csv,text/csv" required className="field"
      onChange={(e) => {
        const input = e.currentTarget;
        const file = input.files?.[0];
        input.setCustomValidity(file && file.size > MAX_CSV_BYTES
          ? `El archivo pesa ${Math.round(file.size / 1024)} KB y el máximo es 512 KB. Exporta menos meses o menos columnas.` : "");
        input.reportValidity();
      }} />
  );
}
