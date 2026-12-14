import { useCallback, useState } from 'react';
import { Alert } from 'react-native';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import * as XLSX from 'xlsx';

const XLSX_MIME =
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

/**
 * Builds a workbook and hands it to the share sheet.
 *
 * The file goes to the cache rather than the document directory: it exists to
 * be passed to another app, and once shared there is nothing to keep. The
 * caller decides the columns — the sheet is written from the keys of the first
 * row, so every row it passes should have the same shape and its headers
 * already in human form.
 */
export function useExcelExport() {
  const [exporting, setExporting] = useState(false);

  const exportToExcel = useCallback(async (
    data: any[],
    filename: string,
    sheetName = 'Sheet1',
  ) => {
    if (!data.length) {
      Alert.alert('Nothing to Export', 'There are no rows to put in the file.');
      return;
    }

    setExporting(true);
    try {
      const sheet = XLSX.utils.json_to_sheet(data);
      const book = XLSX.utils.book_new();
      // Excel refuses a sheet name over 31 characters or containing []:*?/\.
      XLSX.utils.book_append_sheet(book, sheet, sheetName.slice(0, 31));

      const encoded = XLSX.write(book, { type: 'base64', bookType: 'xlsx' });

      const file = new File(Paths.cache, filename);
      // A previous export of the same report is stale; overwrite it.
      if (file.exists) file.delete();
      file.create();
      file.write(encoded, { encoding: 'base64' });

      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(file.uri, {
          mimeType: XLSX_MIME,
          dialogTitle: 'Export',
          UTI: 'com.microsoft.excel.xlsx',
        });
      } else {
        Alert.alert('Saved', `File written to ${file.uri}`);
      }
    } catch (e: any) {
      Alert.alert('Export Failed', e?.message || 'Could not write the file.');
    } finally {
      setExporting(false);
    }
  }, []);

  return { exportToExcel, exporting };
}
