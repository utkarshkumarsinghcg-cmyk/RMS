#!/bin/bash
# Single-node MongoDB replica set on :27018 (transactions need a replica set).
# Downloads the conda-forge `mongodb` package (no Docker / no apt mongodb on Ubuntu 24).
# Assembled from commands that worked in the original sandbox; re-verify on a new machine.
set -e
DIR=${MONGO_DIR:-/tmp/mongo}; mkdir -p "$DIR/data" && cd "$DIR"
if [ ! -x root/bin/mongod ]; then
  curl -sL -O https://conda.anaconda.org/conda-forge/linux-64/mongodb-8.3.7-hc064ac0_0.conda
  unzip -qo mongodb-8.3.7-hc064ac0_0.conda
  python3 -m pip install -q zstandard --break-system-packages
  python3 - <<PY
import zstandard, tarfile, glob
f = glob.glob('$DIR/pkg-*.tar.zst')[0]
with open(f, 'rb') as fh:
    tarfile.open(fileobj=zstandard.ZstdDecompressor().stream_reader(fh), mode='r|').extractall('$DIR/root')
PY
fi
pgrep -x mongod >/dev/null || ./root/bin/mongod --dbpath "$DIR/data" --replSet rs0 --bind_ip 127.0.0.1 --port 27018 --fork --logpath "$DIR/mongod.log" >/dev/null
sleep 4
cd "$(dirname "$0")/../../apps/api" && node -e "
const m=require('mongoose');(async()=>{const c=await m.connect('mongodb://127.0.0.1:27018/?directConnection=true');
try{await c.connection.db.admin().command({replSetInitiate:{_id:'rs0',members:[{_id:0,host:'127.0.0.1:27018'}]}})}catch(e){}
process.exit(0)})()"
echo "mongod ready: mongodb://127.0.0.1:27018/<db>?directConnection=true&replicaSet=rs0"
