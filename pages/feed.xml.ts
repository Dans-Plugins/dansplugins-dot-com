import type {GetServerSideProps} from 'next';
import {getReleaseNews} from '../services/releaseNewsService';
import {renderFeed} from '../utils/newsFeed';
import {getNewsPosts} from '../utils/newsStorage';
import {siteBaseUrl} from '../utils/seo';

// Serves /feed.xml: the announcements and stable releases as RSS. Like the
// sitemap it is not a page: the XML is written straight to the response.
export const getServerSideProps: GetServerSideProps = async ({res}) => {
    const {complete} = await getReleaseNews();
    res.setHeader('Content-Type', 'application/rss+xml; charset=utf-8');
    // Without releases the answer is a partial one: ask again soon.
    res.setHeader('Cache-Control', `public, max-age=${complete.length > 0 ? 900 : 60}`);
    res.write(renderFeed(siteBaseUrl(), getNewsPosts(), complete));
    res.end();
    return {props: {}};
};

// Next.js requires a default export from every file in pages/. The response is
// written in getServerSideProps above, so this component never renders.
const Feed = () => null;

export default Feed;
