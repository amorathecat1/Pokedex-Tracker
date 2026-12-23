require 'webrick'
require 'json'

ROOT = File.expand_path(File.dirname(__FILE__))
SAVE = File.join(ROOT, 'progress.json')
PORT = 8000

server = WEBrick::HTTPServer.new(
  Port: PORT,
  DocumentRoot: ROOT,
  AccessLog: [],
  Logger: WEBrick::Log.new($stderr, WEBrick::Log::WARN)
)

server.mount_proc('/api/caught') do |req, res|
  res['Content-Type'] = 'application/json'
  res['Cache-Control'] = 'no-store'
  begin
    if req.request_method == 'PUT' || req.request_method == 'POST'
      data = JSON.parse(req.body.to_s)
      clean = {}
      data.each { |k, v| clean[k] = 1 if k.to_s =~ /\A\d+\z/ && (1..251).cover?(k.to_i) && v }
      File.write(SAVE + '.tmp', JSON.generate(clean))
      File.rename(SAVE + '.tmp', SAVE)
      res.body = '{"ok":true}'
    else
      res.body = File.exist?(SAVE) ? File.read(SAVE) : '{}'
    end
  rescue StandardError => e
    res.status = 400
    res.body = JSON.generate(error: e.message)
  end
end

trap('INT') { server.shutdown }
trap('TERM') { server.shutdown }
puts "Pokedex tracker running on port #{PORT}. Press Control+C to stop."
puts "Progress is saved in: #{SAVE}"
server.start
