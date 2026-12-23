import { Fragment, useState } from 'react';
import { Box } from '@mui/material';
import { useTranslation } from 'react-i18next';

import { ImportedFile } from 'shared/components';
import { useFeatureFlags } from 'shared/hooks/useFeatureFlags';

import { ImportScheduleHookProps } from './ImportSchedulePopup.types';
import {
  getDuplicateAlwaysAvailableError,
  getInvalidActivitiesError,
  getUploadedScheduleErrors,
  removeExampleRows,
} from './ImportSchedulePopup.utils';
import { commonErrorBoxProps, invalidFileFormatError } from './ImportSchedule.const';

export const useImportSchedule = ({ appletName, scheduleExportData }: ImportScheduleHookProps) => {
  const { t } = useTranslation('app');
  const [isSubmitDisabled, setIsSubmitDisabled] = useState(false);
  const [uploadedFile, setUploadedFile] = useState<null | ImportedFile>(null);
  const [validationError, setValidationError] = useState<JSX.Element | null>(null);
  const isScheduleModel = !!useFeatureFlags()?.featureFlags?.enableScheduleModel;

  const handleSuccessfullyUploaded = (file: ImportedFile) => {
    setUploadedFile(file);
    setIsSubmitDisabled(!file);
  };

  const handleUploadClear = () => {
    setUploadedFile(null);
    setIsSubmitDisabled(true);
  };

  const handleFileReady = (file: ImportedFile | null) => {
    if (!file) return handleUploadClear();

    const data = removeExampleRows(file.data);
    // Only example rows means an empty file; new element so a re-upload shows it again
    if (!data.length) return setValidationError(<>{invalidFileFormatError}</>);

    const {
      notExistentActivities,
      duplicateAlwaysAvailableActivities,
      hasInvalidData,
      ...otherErrors
    } = getUploadedScheduleErrors(scheduleExportData, data, isScheduleModel) || {};

    if (
      hasInvalidData ||
      notExistentActivities?.length ||
      duplicateAlwaysAvailableActivities?.length
    ) {
      const invalidErrors = (
        <>
          {!!notExistentActivities?.length &&
            getInvalidActivitiesError(notExistentActivities, appletName)}
          {!!duplicateAlwaysAvailableActivities?.length &&
            getDuplicateAlwaysAvailableError(duplicateAlwaysAvailableActivities)}
          {hasInvalidData && (
            <>
              <Box {...commonErrorBoxProps}>{t('importScheduleErrors.invalidDataFormat')}</Box>
              {Object.values(otherErrors).map(
                ({ data, id }) => data && <Fragment key={id}>{data}</Fragment>,
              )}
              <Box {...commonErrorBoxProps}>{t('importScheduleErrors.updateReupload')}</Box>
            </>
          )}
        </>
      );

      return setValidationError(invalidErrors);
    }

    return handleSuccessfullyUploaded({ ...file, data });
  };

  return {
    isSubmitDisabled,
    setIsSubmitDisabled,
    uploadedFile,
    validationError,
    setValidationError,
    handleFileReady,
  };
};
