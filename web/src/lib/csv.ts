/** CSV com ponto e vírgula (planilha em pt-BR) e proteção contra fórmula injetada. */
export function toCsv(rows: (string | number)[][]): string {
  const cell = (value: string | number) => {
    let text = String(value);
    if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
    return /[";\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
  };
  return rows.map((row) => row.map(cell).join(";")).join("\r\n");
}

export function downloadCsv(name: string, rows: (string | number)[][]): void {
  const blob = new Blob([`\uFEFF${toCsv(rows)}`], {
    type: "text/csv;charset=utf-8",
  });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = `${name.replace(/[^\p{L}\p{N}-]+/gu, "-")}.csv`;
  link.click();
  URL.revokeObjectURL(link.href);
}
