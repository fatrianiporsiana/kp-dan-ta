<?php

return [
    // Program LibreOffice untuk mengubah template Word/Excel menjadi PDF (terpasang lewat Dockerfile).
    'soffice' => env('SOFFICE_BIN', 'soffice'),
    'batas_detik' => (int) env('SOFFICE_TIMEOUT', 50),
];
