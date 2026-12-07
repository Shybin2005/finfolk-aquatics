import { strToU8, zipSync } from "fflate";
type Cell = string | number | null;
const xml = (v: string) =>
  v
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
export function workbook() {
  const pages: { name: string; rows: Cell[][] }[] = [];
  const sheet = (name: string, headers: string[]) => {
    const rows: Cell[][] = [headers];
    pages.push({ name, rows });
    return { addRow: (row: Cell[]) => rows.push(row) };
  };
  function save() {
    const ns = "http://schemas.openxmlformats.org/spreadsheetml/2006/main",
      rel =
        "http://schemas.openxmlformats.org/officeDocument/2006/relationships",
      pkg = "http://schemas.openxmlformats.org/package/2006/relationships";
    const files: Record<string, Uint8Array> = {};
    function write(path: string, body: string) {
      files[path] = strToU8('<?xml version="1.0" encoding="UTF-8"?>' + body);
    }
    write(
      "[Content_Types].xml",
      '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>' +
        pages
          .map(
            (_, i) =>
              '<Override PartName="/xl/worksheets/sheet' +
              (i + 1) +
              '.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>',
          )
          .join("") +
        "</Types>",
    );
    write(
      "_rels/.rels",
      '<Relationships xmlns="' +
        pkg +
        '"><Relationship Id="rId1" Type="' +
        rel +
        '/officeDocument" Target="xl/workbook.xml"/></Relationships>',
    );
    write(
      "xl/workbook.xml",
      '<workbook xmlns="' +
        ns +
        '" xmlns:r="' +
        rel +
        '"><sheets>' +
        pages
          .map(
            (p, i) =>
              '<sheet name="' +
              xml(p.name) +
              '" sheetId="' +
              (i + 1) +
              '" r:id="rId' +
              (i + 1) +
              '"/>',
          )
          .join("") +
        "</sheets></workbook>",
    );
    write(
      "xl/_rels/workbook.xml.rels",
      '<Relationships xmlns="' +
        pkg +
        '">' +
        pages
          .map(
            (_, i) =>
              '<Relationship Id="rId' +
              (i + 1) +
              '" Type="' +
              rel +
              '/worksheet" Target="worksheets/sheet' +
              (i + 1) +
              '.xml"/>',
          )
          .join("") +
        "</Relationships>",
    );
    pages.forEach(({ rows }, i) =>
      write(
        "xl/worksheets/sheet" + (i + 1) + ".xml",
        '<worksheet xmlns="' +
          ns +
          '"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" state="frozen"/></sheetView></sheetViews><cols><col min="1" max="1" width="42" customWidth="1"/><col min="2" max="12" width="24" customWidth="1"/></cols><sheetData>' +
          rows
            .map(
              (r) =>
                "<row>" +
                r
                  .map((v) =>
                    v === null
                      ? "<c/>"
                      : typeof v === "number"
                        ? "<c><v>" + v + "</v></c>"
                        : '<c t="inlineStr"><is><t>' + xml(v) + "</t></is></c>",
                  )
                  .join("") +
                "</row>",
            )
            .join("") +
          "</sheetData></worksheet>",
      ),
    );
    return zipSync(files);
  }
  return { sheet, save };
}
