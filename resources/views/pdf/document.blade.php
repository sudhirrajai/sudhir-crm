<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>{{ $document->title }}</title>
<style>
  @page {
    size: A4;
    margin: 16mm 16mm 18mm 16mm;
  }
  * { box-sizing: border-box; }
  body {
    font-family: "DejaVu Sans", sans-serif;
    font-size: 11px;
    line-height: 1.6;
    color: #111827;
    margin: 0;
    padding: 0;
  }
  h1 { font-size: 18px; font-weight: bold; margin: 0 0 10px 0; color: #111827; page-break-after: avoid; }
  h2 { font-size: 14px; font-weight: bold; margin: 16px 0 6px 0; color: #111827; page-break-after: avoid; }
  h3 { font-size: 12px; font-weight: bold; margin: 12px 0 5px 0; color: #1f2937; page-break-after: avoid; }
  p { margin: 0 0 8px 0; color: #1f2937; }
  ul, ol { padding-left: 18px; margin: 0 0 10px 0; }
  li { margin-bottom: 3px; color: #1f2937; }
  blockquote {
    border-left: 3px solid #d9e81c;
    background: #f9fafb;
    padding: 7px 12px;
    margin: 10px 0;
    font-style: italic;
    color: #374151;
    page-break-inside: avoid;
  }
  hr { border: 0; border-top: 1px solid #e5e7eb; margin: 14px 0; }
  table {
    width: 100%;
    border-collapse: collapse;
    margin: 12px 0 14px 0;
    font-size: 10px;
  }
  thead { display: table-header-group; }
  tr { page-break-inside: avoid; }
  th, td {
    border: 1px solid #d1d5db;
    padding: 6px 8px;
    text-align: left;
    vertical-align: top;
    word-wrap: break-word;
  }
  th {
    background-color: #f3f4f6;
    font-weight: bold;
    color: #111827;
  }
  td {
    background-color: #ffffff;
    color: #1f2937;
  }
  img {
    max-width: 100%;
    height: auto;
    margin: 10px 0;
    page-break-inside: avoid;
  }
</style>
</head>
<body>
  {!! $document->content ?: '<p>No content written yet.</p>' !!}

  <script type="text/php">
    if (isset($pdf)) {
      $pdf->page_script('
        $font = $fontMetrics->get_font("DejaVu Sans", "normal");
        $size = 8.5;
        $pageText = "Page " . $PAGE_NUM . " of " . $PAGE_COUNT;
        $width = $fontMetrics->get_text_width($pageText, $font, $size);
        $pdf->text(($pdf->get_width() - $width) / 2, $pdf->get_height() - 28, $pageText, $font, $size, array(0.42, 0.45, 0.5));
      ');
    }
  </script>
</body>
</html>
