#!/usr/bin/perl
use strict;
use warnings;
use JSON::PP;
use Time::HiRes qw(time);
$ENV{LC_ALL}='C';

sub validate_config {
    my ($c)=@_;
    die "Configuration must be an object\n" unless ref($c) eq 'HASH';
    # Accept the previous single-URL format for a reversible upgrade.
    my $sites=$c->{sites};
    $sites=[{id=>'stonewall-infrastructure',name=>'Stonewall Infrastructure',url=>$c->{url}}]
        if !defined($sites) && defined($c->{url});
    die "sites must contain 1 to 8 websites\n" unless ref($sites) eq 'ARRAY' && @$sites && @$sites<=8;
    my %ids;
    for my $s (@$sites) {
        die "Each site needs a unique id, name, and HTTPS URL\n" unless ref($s) eq 'HASH'
            && defined($s->{id}) && $s->{id} =~ /\A[a-zA-Z0-9_-]{1,64}\z/ && !$ids{$s->{id}}++
            && defined($s->{name}) && !ref($s->{name}) && length($s->{name}) && length($s->{name})<=100
            && defined($s->{url}) && $s->{url} =~ m{\Ahttps://[a-zA-Z0-9.-]+(?::\d{1,5})?(?:/[^\s\#]*)?\z};
    }
    return $sites;
}
sub interpret {
    my ($raw,$exit,$url)=@_;
    my ($code,$total,$redirects,$effective)=split /\t/,$raw,4;
    my %errors=(5=>'Proxy resolution failed',6=>'DNS resolution failed',7=>'Connection failed',28=>'Request timed out',35=>'TLS handshake failed',47=>'Too many redirects',51=>'TLS certificate verification failed',60=>'TLS certificate verification failed',63=>'Response exceeded size limit',127=>'curl unavailable');
    my $valid=defined($code) && $code =~ /^\d{3}$/ && defined($total) && $total =~ /^\d+(?:\.\d+)?$/;
    my $status=$valid && $code ne '000' ? 0+$code : undef;
    my $ok=$exit==0 && defined($status) && $status>=200 && $status<300;
    return {url=>$url,effectiveUrl=>$effective,http=>$status,
        elapsedMs=>$valid ? int($total*1000+.5):undef,
        redirects=>defined($redirects) && $redirects =~ /^\d+$/ ? 0+$redirects:undef,
        ok=>$ok?JSON::PP::true:JSON::PP::false,
        error=>$exit ? ($errors{$exit}//"curl failed (exit $exit)") : !$valid ? 'Unrecognized curl output' : undef,
        exitCode=>$exit};
}
sub curl_args {
    my ($url)=@_;
    return ('/usr/bin/curl','-q','--silent','--location','--max-redirs','5',
        '--proto','=https','--proto-redir','=https','--connect-timeout','5',
        '--max-time','15','--max-filesize','5242880',
        '--user-agent','Stonewall-SITEWATCH/0.2.0','--output','/dev/null',
        '--write-out','%{http_code}\t%{time_total}\t%{num_redirects}\t%{url_effective}',
        '--url',$url);
}
sub collect_sites {
    my ($sites)=@_;
    my @jobs;
    # Start every curl before waiting for any: a failing endpoint cannot block
    # launching a healthy site's independent check. Output is bounded metrics only.
    for my $site (@$sites) {
        my $started=time;
        my $pid=open(my $pipe,'-|');
        if (!defined $pid) {
            push @jobs,{site=>$site,started=>$started,error=>'Cannot start collector process'};
            next;
        }
        if (!$pid) {
            open STDERR,'>','/dev/null';
            exec curl_args($site->{url});
            exit 127;
        }
        push @jobs,{site=>$site,started=>$started,pid=>$pid,pipe=>$pipe};
    }
    my @results;
    for my $job (@jobs) {
        my $site=$job->{site};
        my $d;
        if ($job->{error}) {
            $d={url=>$site->{url},ok=>undef,error=>$job->{error},http=>undef,elapsedMs=>undef,redirects=>undef};
        } else {
            my $pipe=$job->{pipe};
            my $raw;
            my $timed_out;
            eval {
                local $SIG{ALRM}=sub {die "Collector deadline exceeded\n"};
                # Total watchdog measured from launch, not from the previous read.
                my $remaining=20-(time-$job->{started});
                alarm($remaining>0 ? int($remaining)+1 : 1);
                local $/; $raw=<$pipe>//'';
                alarm 0;
            };
            $timed_out=$@;
            alarm 0;
            kill 'KILL',$job->{pid} if $timed_out;
            close $pipe;
            my $status=$?;
            my $exit=($status & 127) ? 128+($status & 127) : $status>>8;
            $d=interpret($raw//'',$timed_out ? 28 : $exit,$site->{url});
            # Malformed output, killed process, and missing executable are local
            # collection failures, not evidence that a remote website is down.
            $d->{ok}=undef if !$timed_out && (!$raw || $exit==127 || $exit>=128 || ($exit==0 && $d->{error}));
        }
        $d->{id}=$site->{id}; $d->{name}=$site->{name};
        $d->{startedTime}=$job->{started}; $d->{completedTime}=time;
        push @results,$d;
    }
    return \@results;
}
sub main {
    my $path=$0; $path =~ s/[^\/]+$/config.json/;
    open my $fh,'<',$path or die "Cannot read config.json: $!\n";
    local $/; my $c=decode_json(<$fh>); close $fh;
    my $sites=validate_config($c);
    my $results=collect_sites($sites);
    print encode_json({version=>'0.2.0',sites=>$results,completedTime=>time});
}
main() unless caller;
1;
