#!/usr/bin/perl
use strict;
use warnings;
use JSON::PP;
use Time::HiRes qw(time);
$ENV{LC_ALL} = 'C';
# No shell interpolation; every subprocess has a hard deadline.
sub run {
    my (@args) = @_;
    my $pid = open(my $fh, '-|');
    return '' unless defined $pid;
    if (!$pid) { open STDERR, '>', '/dev/null'; exec @args; exit 127; }
    my $out = '';
    eval { local $SIG{ALRM} = sub { die "timeout\n" }; alarm 4; local $/; $out = <$fh> // ''; alarm 0; };
    alarm 0;
    kill 'KILL', $pid if $@;
    close $fh;
    return $out;
}
sub route {
    my ($s) = @_;
    my ($i) = $s =~ /^\s*interface:\s*(\S+)/m;
    my ($g) = $s =~ /^\s*gateway:\s*(\S+)/m;
    return ($i, $g);
}
sub counters {
    my ($s, $iface) = @_;
    my @lines = split /\n/, $s;
    my @head = split /\s+/, shift(@lines) // '';
    my %idx; @idx{@head} = (0..$#head);
    return undef unless defined $idx{Ibytes} && defined $idx{Obytes};
    for (@lines) {
        my @v = split /\s+/;
        next unless ($v[0] // '') eq $iface && /<Link#/;
        my ($rx,$tx) = @v[@idx{qw(Ibytes Obytes)}];
        return {rx=>0+$rx, tx=>0+$tx} if defined $tx && $rx =~ /^\d+$/ && $tx =~ /^\d+$/;
    }
    return undef;
}
sub ping_result {
    my ($s) = @_;
    my ($loss) = $s =~ /([\d.]+)% packet loss/;
    my ($avg) = $s =~ /(?:round-trip|rtt).*?=\s*[\d.]+\/([\d.]+)\//;
    return {loss=>defined($loss)?0+$loss:undef, ms=>defined($avg)?0+$avg:undef};
}
sub main {
    my $cfg_path = $0; $cfg_path =~ s/[^\/]+$/config.json/;
    open my $f, '<', $cfg_path or die "Cannot read config.json: $!\n";
    local $/; my $cfg = decode_json(<$f>); close $f;
    my %d = (version=>'0.1.0');
    if ($^O ne 'darwin') { print encode_json({%d,error=>'macOS required; no measurements collected'}); return; }
    my ($iface,$gateway) = route(run('/sbin/route','-n','get','default'));
    $d{interface}=$iface; $d{gateway}=$gateway;
    my $ports=run('/usr/sbin/networksetup','-listallhardwareports');
    my @links;
    while ($ports =~ /Hardware Port: ([^\n]+)\nDevice: (\S+)/g) {
        my ($name,$device)=($1,$2);
        next unless $device =~ /^[a-zA-Z0-9]+$/;
        $d{hardware}=$name if defined($iface) && $device eq $iface;
        if ($name =~ /Wi-Fi|AirPort|Ethernet|LAN/i) {
            my $status=run('/sbin/ifconfig',$device);
            my ($state)=$status =~ /status:\s*(\S+)/;
            push @links, {name=>$name, interface=>$device, status=>$state // 'unknown'};
        }
    }
    $d{links}=\@links;
    if (defined $iface && $iface =~ /^[a-zA-Z0-9]+$/) {
        my $ifc=run('/sbin/ifconfig',$iface);
        ($d{ipv4}) = $ifc =~ /\binet\s+(\d+\.\d+\.\d+\.\d+)/;
        ($d{link}) = $ifc =~ /status:\s*(\S+)/;
        $d{link} //= 'unknown';
        $d{hardware} //= 'virtual / unknown';
        $d{counters}=counters(run('/usr/sbin/netstat','-ibn','-I',$iface),$iface);
    }
    $d{sampleTime}=time;
    my $dns=run('/usr/sbin/scutil','--dns');
    my %seen; $d{dns}=[grep {!$seen{$_}++} ($dns =~ /nameserver\[\d+\]\s*:\s*(\S+)/g)];
    $d{probes}=$cfg->{activeProbes}?JSON::PP::true:JSON::PP::false;
    if ($cfg->{activeProbes}) {
        my $target=$cfg->{internetTarget} // '';
        die "internetTarget must be an IPv4 address\n" unless $target =~ /^(?:\d{1,3}\.){3}\d{1,3}$/ && !grep {$_>255} split /\./,$target;
        $d{internetTarget}=$target;
        if (defined $gateway && $gateway =~ /^(?:\d{1,3}\.){3}\d{1,3}$/) {
            $d{gatewayProbe}=ping_result(run('/sbin/ping','-n','-c','2','-W','1000','-t','3',$gateway));
        }
        $d{internetProbe}=ping_result(run('/sbin/ping','-n','-c','2','-W','1000','-t','3',$target));
        my $name=$cfg->{dnsName} // '';
        die "Invalid dnsName\n" unless length($name)<254 && $name =~ /^[a-zA-Z0-9][a-zA-Z0-9.-]*$/;
        my $start=time;
        my $answer=run('/usr/bin/dscacheutil','-q','host','-a','name',$name);
        $d{dnsProbe}={name=>$name, ok=>($answer =~ /(?:ip_address|ipv6_address):/ ? JSON::PP::true : JSON::PP::false), elapsedMs=>int((time-$start)*1000)};
    }
    # Suppress mixed snapshots after route changes during probes.
    my ($end_iface,$end_gateway)=route(run('/sbin/route','-n','get','default'));
    if (($end_iface//'') ne ($iface//'') || ($end_gateway//'') ne ($gateway//'')) {
        print encode_json({version=>'0.1.0',error=>'Route changed during sample; retrying next refresh'}); return;
    }
    $d{completedTime}=time;
    print encode_json(\%d);
}
main() unless caller;
1;
