#!/usr/bin/env bash
set -euo pipefail
export LC_ALL=C

test "$(dpkg --print-architecture)" = amd64
grep -qx 'VERSION_CODENAME=noble' /etc/os-release

snapshot=https://snapshot.ubuntu.com/ubuntu/20261216T000000Z
keyring=/usr/share/keyrings/ubuntu-archive-keyring.gpg
fingerprint=F6ECB3762474EDA9D21B7022871920D1991BC93C
declare -A release_hashes=(
    [noble]=cdb2f31d809f589719a53c6ad15f255b27569c4059542ada282aaa21b8e164b0
    [noble-updates]=6348253fc5b21800501194196f424f720b76ab1971df18a8a7e5f3a12f6d1d39
    [noble-security]=e44e132c32530cd6b1d9903c4998d6957c130d71c6eb7d8002cee9dd3a9df881
)
pockets=(noble noble-updates noble-security)
for pocket in "${pockets[@]}"; do
    printf 'deb [arch=amd64 signed-by=%s] %s %s main\n' "$keyring" "$snapshot" "$pocket"
done > /tmp/foodwise-noble.list

mkdir -p /tmp/foodwise-apt-lists/partial
apt_options=(
    -o Dir::Etc::SourceList=/tmp/foodwise-noble.list
    -o Dir::Etc::SourceParts=-
    -o Dir::State::Lists=/tmp/foodwise-apt-lists
    -o Acquire::https::CaInfo=/runner-ca.pem
    -o Acquire::Languages=none
    -o Acquire::Retries=0
    -o APT::Update::Error-Mode=any
)
apt-get "${apt_options[@]}" update

for pocket in "${pockets[@]}"; do
    prefix="/tmp/foodwise-apt-lists/snapshot.ubuntu.com_ubuntu_20261216T000000Z_dists_$pocket"
    release="${prefix}_InRelease"
    printf '%s  %s\n' "${release_hashes[$pocket]}" "$release" | sha256sum -c
    gpgv --keyring "$keyring" --status-fd 1 "$release" > "/report/$pocket.signature.txt"
    grep -Eq "^\[GNUPG:\] VALIDSIG $fingerprint " "/report/$pocket.signature.txt"
    cp "$release" "/report/$pocket.InRelease"
    shopt -s nullglob
    indexes=("${prefix}_main_binary-amd64_Packages"*)
    test "${#indexes[@]}" = 1
    /usr/lib/apt/apt-helper cat-file "${indexes[0]}" > "/indexes/$pocket.Packages"
done

gcc13='13.3.0-6ubuntu2~24.04.2'
gcc14='14.2.0-4ubuntu2~24.04.2'
glibc='2.39-0ubuntu8.13'
roots=(
    "gcc-13=$gcc13" "g++-13=$gcc13" "cpp-13=$gcc13" "libgcc-13-dev=$gcc13" "libstdc++-13-dev=$gcc13"
    "libstdc++6=$gcc14" "libgcc-s1=$gcc14"
    "libc6=$glibc" "libc-bin=$glibc" "libc6-dev=$glibc"
    bash binutils ca-certificates cmake coreutils curl findutils git grep make mawk pkg-config python3 python3-apt sed
)
printf '%s\n' "${roots[@]}" > /report/requested-packages.txt
dpkg-query -W -f='${db:Status-Status}\t${Package}\t${Architecture}\t${Version}\n' > /report/base-packages.tsv
apt-get "${apt_options[@]}" --simulate --no-remove --no-install-recommends install "${roots[@]}" \
    | tee /report/apt-simulation.txt
