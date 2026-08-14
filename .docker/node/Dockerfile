FROM node:26-alpine

RUN apk add --no-cache git

COPY .docker/node/start-node-preset /usr/local/bin/start-node-preset
COPY .docker/node/start-queue-node-preset /usr/local/bin/start-queue-node-preset
COPY .docker/node/start-realtime-preset /usr/local/bin/start-realtime-preset
RUN chmod +x /usr/local/bin/start-node-preset /usr/local/bin/start-queue-node-preset \
    /usr/local/bin/start-realtime-preset

WORKDIR /workspace
