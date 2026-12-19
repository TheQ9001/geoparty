FROM golang:tip-alpine3.25

WORKDIR /user/local/app

COPY go.mod go.sum ./
RUN go mod download

COPY . .

RUN CGO_ENABLED=0 go build -o geoparty .

EXPOSE 8090

CMD ["./geoparty"]
