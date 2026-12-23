import React from 'react';
import {Box, Button, IconButton, Paper, Typography} from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import CodeIcon from '@mui/icons-material/Code';
import SportsEsportsIcon from '@mui/icons-material/SportsEsports';
import {EXPERIENCE_BANNER_ID, EXPERIENCE_CHOSEN_ATTRIBUTE} from '../utils/experience';

interface ExperienceBannerProps {
    open: boolean;
    onChoosePlayer: () => void;
    onChooseDeveloper: () => void;
}

/**
 * First-visit choice between the plugin catalogue and the developer portal. It
 * sits above the catalogue rather than over it, so nothing has to be answered
 * before the plugins can be seen. Closing it counts as "I run a server", the
 * common case.
 */
const ExperienceBanner: React.FC<ExperienceBannerProps> = ({open, onChoosePlayer, onChooseDeveloper}) => {
    if (!open) {
        return null;
    }
    return (
        <Paper
            component="section"
            id={EXPERIENCE_BANNER_ID}
            variant="outlined"
            aria-labelledby="experience-banner-title"
            sx={{
                position: 'relative',
                display: 'flex',
                flexWrap: 'wrap',
                alignItems: 'center',
                justifyContent: 'center',
                columnGap: 2,
                rowGap: 1,
                mb: 3,
                py: 1.5,
                pl: 2,
                // Room for the close button in the corner.
                pr: 7,
                [`html[${EXPERIENCE_CHOSEN_ATTRIBUTE}] &`]: {display: 'none'},
            }}
        >
            <Typography id="experience-banner-title" variant="body1" component="h2" sx={{fontWeight: 600}}>
                What brings you here?
            </Typography>
            <Box sx={{display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: 1}}>
                <Button variant="outlined" onClick={onChoosePlayer} startIcon={<SportsEsportsIcon/>} sx={{minHeight: 44}}>
                    I run a server
                </Button>
                <Button variant="outlined" onClick={onChooseDeveloper} startIcon={<CodeIcon/>} sx={{minHeight: 44}}>
                    I build plugins
                </Button>
            </Box>
            <IconButton aria-label="Close" onClick={onChoosePlayer} sx={{position: 'absolute', top: 4, right: 4, width: 44, height: 44}}>
                <CloseIcon/>
            </IconButton>
        </Paper>
    );
};

export default ExperienceBanner;
