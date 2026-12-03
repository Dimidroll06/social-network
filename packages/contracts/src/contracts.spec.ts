import { QUEUES } from './common.js';
import { postsContract, PostsPatterns } from './posts.js';
import { usersContract, UsersPatterns } from './users.js';

const timestamp = new Date().toISOString();

describe('service contracts', () => {
  it('cover every users pattern', () => {
    expect.hasAssertions();
    expect(Object.keys(usersContract).toSorted()).toStrictEqual(
      Object.values(UsersPatterns).toSorted(),
    );
  });

  it('cover every posts pattern', () => {
    expect.hasAssertions();
    expect(Object.keys(postsContract).toSorted()).toStrictEqual(
      Object.values(PostsPatterns).toSorted(),
    );
  });

  it('parse responses produced by the users service', () => {
    expect.hasAssertions();

    const ping = {
      service: QUEUES.users,
      status: 'ok',
      timestamp,
    };
    const readiness = {
      database: 'ok',
      service: QUEUES.users,
      status: 'ok',
      timestamp,
    };

    expect(usersContract[UsersPatterns.Ping].response.parse(ping)).toStrictEqual(ping);
    expect(usersContract[UsersPatterns.Readiness].response.parse(readiness)).toStrictEqual(
      readiness,
    );
  });

  it('parse responses produced by the posts service', () => {
    expect.hasAssertions();

    const ping = {
      service: QUEUES.posts,
      status: 'ok',
      timestamp,
    };
    const readiness = {
      database: 'error',
      service: QUEUES.posts,
      status: 'error',
      timestamp,
    };

    expect(postsContract[PostsPatterns.Ping].response.parse(ping)).toStrictEqual(ping);
    expect(postsContract[PostsPatterns.Readiness].response.parse(readiness)).toStrictEqual(
      readiness,
    );
  });

  it('reject a response with the wrong service', () => {
    expect.hasAssertions();

    expect(
      usersContract[UsersPatterns.Ping].response.safeParse({
        service: QUEUES.posts,
        status: 'ok',
        timestamp,
      }).success,
    ).toBe(false);
  });
});
