# Node image
FROM node:current-alpine
# Install the packages
RUN npm install -g truffle
RUN mkdir /truffle
WORKDIR /truffle
COPY truffle-config.js package.json /truffle/
COPY contracts/ /truffle/contracts/
COPY migrations/ /truffle/migrations/
RUN find /truffle/ -type f -exec chmod a-x {} \; 
RUN npm install --production
ENV NODE_OPTIONS=--openssl-legacy-provider

ENTRYPOINT ["sh", "-c", "echo migrate | truffle develop"]
