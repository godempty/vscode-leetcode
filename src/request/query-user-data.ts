import { UserDataType } from '../globalState';
import { urls } from '../shared';
import { LcAxios } from '../utils/httpUtils';

const graphqlStr = `
    query globalData {
        userStatus {
            isPremium
            isVerified
            username
            avatar
            isSignedIn
        }
    }
`;

export const queryUserData = async (cookie: string): Promise<UserDataType> => {
	return LcAxios(
		urls.userGraphql,
		{
			method: 'POST',
			timeout: 15_000,
			data: {
				query: graphqlStr,
				variables: {},
			},
		},
		cookie,
	).then((res) => res.data.data.userStatus);
};
