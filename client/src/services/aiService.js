import axios from './axiosConfig';

export const getMoodRecommendations = async ({ mood, message = '', hour = new Date().getHours() } = {}) => {
    return axios.post('/ai/recommend', { mood, message, hour });
};

export const askCompanion = async ({
    mode = 'qa',
    movieSlug,
    movieName,
    episodeName,
    currentTime = 0,
    recentSubtitles = '',
    categories = [],
    overview = '',
    question = '',
    isEmbed = false,
} = {}) => {
    return axios.post('/ai/companion-chat', {
        mode,
        movieSlug,
        movieName,
        episodeName,
        currentTime,
        recentSubtitles,
        categories,
        overview,
        question,
        isEmbed,
    });
};
