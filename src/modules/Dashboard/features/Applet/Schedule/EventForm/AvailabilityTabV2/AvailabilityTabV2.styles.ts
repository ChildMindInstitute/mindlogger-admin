import { Box, styled } from '@mui/material';

import {
  StyledBodySmall,
  StyledFlexTopStart,
  StyledLabelLarge,
  StyledTitleMedium,
  theme,
  variables,
} from 'shared/styles';

export const StyledSection = styled(Box)`
  display: flex;
  flex-direction: column;
  gap: ${theme.spacing(1.6)};
  margin: ${theme.spacing(2.4, 0)};
  padding: ${theme.spacing(2.4)};
  border: ${variables.borderWidth.md} solid ${variables.palette.surface_variant};
  border-radius: ${variables.borderRadius.lg2};
`;

export const StyledSectionTitle = styled(StyledTitleMedium)`
  color: ${variables.palette.on_surface};
`;

export const StyledSubtitle = styled(StyledLabelLarge)`
  color: ${variables.palette.on_surface_variant};
`;

export const StyledRow = styled(StyledFlexTopStart)`
  gap: ${theme.spacing(2.4)};

  & > * {
    flex: 1;
  }
`;

export const StyledHelper = styled(StyledBodySmall)`
  color: ${variables.palette.on_surface_variant};
`;
